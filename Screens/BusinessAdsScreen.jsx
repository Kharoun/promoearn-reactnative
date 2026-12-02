/**
 * BusinessAdsScreen.jsx — PromoEarn
 * "Advertise your business" flow, opened from Home → Quick Actions.
 * Business owners pick a goal (visits, followers, sign-ups…), set how many people
 * they want to reach, pay with Flutterwave, and the ad is reviewed by admin.
 *
 * Uses the SAME backend as the old campaign form:
 *   POST /campaigns/upload-media · POST /campaigns/submit · POST /payments/verify-payment
 * Props: user, C (theme colors)
 */
import { useState, useRef } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, Modal,
  Platform, Alert, ActivityIndicator, Image, StyleSheet,
} from "react-native";
import { WebView } from "react-native-webview";
import * as ImagePicker from "expo-image-picker";
import { fonts } from "../utils/typography";
import { apiClient, apiFormData } from "../services/apiClient";

const DEFAULT_C = {
  blue: "#1A56DB", blueSoft: "#EEF4FF", dark: "#0F172A", white: "#FFFFFF",
  green: "#10B981", greenSoft: "#F0FDF4", gold: "#F59E0B", goldSoft: "#FFFBEB",
  red: "#EF4444", muted: "#64748B", border: "#E2E8F0", slate: "#94A3B8",
  bg: "#F8FAFF", card: "#FFFFFF",
};

// ── Pricing (same numbers as the old campaign form) ─────────────────────────
const PRICE_PER_SLOT = 0.013;
const FEE_PCT = 0.15;
const HIDDEN_FEE = 0.67;
const MIN_SLOTS = 100;
const NGN_RATE = 1500;
const r2 = (n) => Math.round(n * 100) / 100;
const quoteFor = (slots) => {
  const s = parseInt(slots) || 0;
  const total = r2(PRICE_PER_SLOT * s * (1 + FEE_PCT));
  return { total, shown: r2(total + HIDDEN_FEE) };
};

// `key` must stay one of the task types your backend already accepts
const GOALS = [
  { key: "clicks",    icon: "🛒", label: "Visit my website or shop", desc: "Send people to your site, store or product page", color: "#EC4899" },
  { key: "followers", icon: "👥", label: "Follow my page",           desc: "Grow your Instagram, TikTok, Facebook or YouTube",  color: "#8B5CF6" },
  { key: "signup",    icon: "✍️", label: "Sign up / register",       desc: "Get people to join your platform or list",          color: "#10B981" },
  { key: "downloads", icon: "⬇️", label: "Download my app",          desc: "Drive installs of your app",                        color: "#F59E0B" },
  { key: "views",     icon: "▶️", label: "Watch my video",           desc: "Get more views on your video or ad",                color: "#1A56DB" },
  { key: "likes",     icon: "👍", label: "Like my post",             desc: "More likes on a post or page",                      color: "#EF4444" },
  { key: "shares",    icon: "🔁", label: "Share my post",            desc: "Spread your offer by sharing",                      color: "#06B6D4" },
  { key: "comments",  icon: "💬", label: "Comment on my post",       desc: "Boost engagement with comments",                    color: "#F97316" },
  { key: "custom",    icon: "✏️", label: "Something else",           desc: "Tell us exactly what you want people to do",        color: "#64748B" },
];

const CATEGORIES = [
  "Fashion", "Food & Drinks", "Beauty", "Tech", "Real Estate", "Education",
  "Health", "Entertainment", "Services", "Retail", "Finance", "Other",
];
const PLATFORMS = [
  "Website", "Instagram", "TikTok", "Facebook", "YouTube", "WhatsApp", "X / Twitter", "Other",
];

const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;
const naira = (usd) => `₦${Math.round((Number(usd) || 0) * NGN_RATE).toLocaleString()}`;

export default function BusinessAdsSection({ user, C: CProp, onPaid }) {
  const C = { ...DEFAULT_C, ...(CProp || {}) };

  const empty = {
    brandName: "", contactEmail: user?.email || "", pitch: "",
    slots: "", link: "", description: "", notes: "",
  };
  const [form, setForm]         = useState(empty);
  const [category, setCategory] = useState(null);
  const [goal, setGoal]         = useState(null);
  const [platform, setPlatform] = useState(null);
  const [customGoal, setCustomGoal] = useState("");
  const [media, setMedia]       = useState([]);
  const [step, setStep]         = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [pay, setPay]           = useState(null);      // { url, reference }
  const [payStep, setPayStep]   = useState("checkout"); // checkout | verifying
  const [payError, setPayError] = useState("");
  const [done, setDone]         = useState(false);
  const verifyingRef            = useRef(false);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const slotsNum = parseInt(form.slots) || 0;
  const slotsOk  = slotsNum >= MIN_SLOTS;
  const quote    = slotsOk ? quoteFor(slotsNum) : null;
  const [payWith, setPayWith] = useState("flutterwave");
const balance = Number(user?.balance) || 0;
const canUseBalance = !!quote && balance >= quote.shown;
const effectivePay = payWith === "balance" && canUseBalance ? "balance" : "flutterwave";
  const goalMeta = GOALS.find((g) => g.key === goal);

  const step1Ok =
  form.brandName.trim().length >= 2 && /\S+@\S+\.\S+/.test(form.contactEmail) &&
  !!category && !!goal && slotsOk &&
  (goal !== "custom" || customGoal.trim().length >= 5);
  const step2Ok = form.link.trim().length >= 4 && !!platform;

  const normalizeLink = (l) => {
    const t = l.trim();
    return /^https?:\/\//i.test(t) ? t : `https://${t}`;
  };

  // ── Media ───────────────────────────────────────────────────────────────
  const pickMedia = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsMultipleSelection: true,
        quality: 0.85,
      });
      if (!r.canceled && r.assets?.length) {
        setMedia((p) => [
          ...p,
          ...r.assets.map((a) => ({
            uri: a.uri,
            name: a.fileName || `media_${Date.now()}`,
            type: a.type === "video" ? "video/mp4" : "image/jpeg",
            isVideo: a.type === "video",
          })),
        ].slice(0, 6));
      }
    } catch {
      Alert.alert("Not available", "Media picker unavailable.");
    }
  };

  const uploadMedia = async () => {
    if (!media.length) return [];
    const fd = new FormData();
    media.forEach((f) => fd.append("files", { uri: f.uri, type: f.type, name: f.name }));
    try {
      const r = await apiFormData("/campaigns/upload-media", fd);
      return r.success ? r.data?.urls || [] : [];
    } catch {
      return [];
    }
  };

  // ── Submit, then open Flutterwave ───────────────────────────────────────
  const handleSubmit = async () => {
    if (!step1Ok || !step2Ok) {
      Alert.alert("Missing details", "Please complete all required fields.");
      return;
    }
    setSubmitting(true);
    try {
      const mediaUrls = await uploadMedia();
      const userDisplayName =
        [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.username || user?.email || "Unknown";
      const link = normalizeLink(form.link);

      // Business details are sent as their own fields AND written into the description,
      // so the admin sees them even if the backend ignores unknown fields.
      const fullDescription = [
        goal === "custom" && `Custom goal: ${customGoal.trim()}`,
        form.pitch.trim() && `Pitch: ${form.pitch.trim()}`,
        form.pitch.trim() && `Pitch: ${form.pitch.trim()}`,
        `Business category: ${category}`,
        `Platform: ${platform}`,
        form.description.trim() && `What users should do: ${form.description.trim()}`,
      ].filter(Boolean).join("\n");

      const res = await apiClient("/campaigns/submit", {
        method: "POST",
        body: {
          brandName: form.brandName.trim(),
          taskType: goal,
          targetCount: 0,
          slots: slotsNum,
          pageLink: link,
          description: fullDescription,
          mediaNote: form.notes,
          contactEmail: form.contactEmail.trim(),
          mediaUrls,
          mediaCount: media.length,
          quotedTotal: quote?.total,
          quotedPerUser: PRICE_PER_SLOT,
          status: "pending_payment",
          submittedBy: user?.uid,
          userDisplayName,
          userEmail: user?.email,
          userUsername: user?.username,
          // extra business fields
          adType: "business",
          businessCategory: category,
          businessPitch: form.pitch.trim(),
          customGoal: goal === "custom" ? customGoal.trim() : "",
          platform,   payWith: effectivePay,
        },
      });

      if (res.success) {
        if (res.data?.paid) {            // paid from balance → done immediately
          setDone(true);
          onPaid?.();                    // refresh user so balance updates everywhere
        } else {
          verifyingRef.current = false;
          setPayError("");
          setPayStep("checkout");
          setPay({ url: res.data.checkoutUrl, reference: res.data.reference });
          if (Platform.OS === "web") window.open(res.data.checkoutUrl, "_blank");
        }
      } else {
        Alert.alert("Error", res.message || "Submission failed.");
      }
    } catch {
      Alert.alert("Error", "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };
  const confirmAndSubmit = () => {
    if (effectivePay !== "balance") return handleSubmit();
    const msg = `${money(quote.shown)} will be deducted from your balance of ${money(balance)}.`;
    if (Platform.OS === "web") {
      if (window.confirm(msg)) handleSubmit();
    } else {
      Alert.alert("Pay from your balance?", msg, [
        { text: "Cancel", style: "cancel" },
        { text: "Pay now", onPress: handleSubmit },
      ]);
    }
  };
  const verifyPayment = async () => {
    if (!pay || verifyingRef.current) return;
    verifyingRef.current = true;
    setPayStep("verifying");
    setPayError("");
    try {
      const res = await apiClient("/payments/verify-payment", {
        method: "POST",
        body: { reference: pay.reference },
      });
      if (res.success) {
        setPay(null);
        setDone(true);
      } else {
        setPayError(res.message || "Payment not confirmed yet. If you just paid, wait a moment and tap again.");
        setPayStep("checkout");
        verifyingRef.current = false;
      }
    } catch {
      setPayError("Network error. Please try again.");
      setPayStep("checkout");
      verifyingRef.current = false;
    }
  };

  const reset = () => {
    setPayWith("flutterwave");
    setCustomGoal("");
    setForm({ ...empty, contactEmail: user?.email || "" });
    setCategory(null); setGoal(null); setPlatform(null); setMedia([]);
    setStep(1); setDone(false); setPay(null); setPayError("");
  };

  // ═══ SUCCESS ════════════════════════════════════════════════════════════
  if (done) {
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 28 }}>
        <Text style={{ fontSize: 56, marginBottom: 14 }}>🚀</Text>
        <Text style={{ fontFamily: fonts.black, fontSize: 24, color: C.dark, textAlign: "center", marginBottom: 14 }}>
          Your ad is in review
        </Text>
        <View style={{ backgroundColor: C.greenSoft, borderRadius: 16, padding: 16, width: "100%", marginBottom: 14 }}>
          {[
            ["✅", effectivePay === "balance" ? "Paid from your balance" : "Payment received"],
            ["👀", "Our team checks your ad, usually within 24 hours"],
            ["⚡", "Once approved, real people start promoting your business"],
            ["📧", `Updates go to ${form.contactEmail}`],
          ].map(([ic, tx], i, a) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: i < a.length - 1 ? 1 : 0, borderBottomColor: C.border }}>
              <Text style={{ fontSize: 16 }}>{ic}</Text>
              <Text style={{ fontSize: 13, color: C.dark, flex: 1 }}>{tx}</Text>
            </View>
          ))}
        </View>
        <Text style={{ fontSize: 12, color: C.muted, textAlign: "center", marginBottom: 22, lineHeight: 18 }}>
          Track the status any time under "My Ads" on the Home screen.
        </Text>
        <TouchableOpacity onPress={reset} activeOpacity={0.85}
          style={{ backgroundColor: C.blue, borderRadius: 14, paddingHorizontal: 32, paddingVertical: 14 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: "#FFF" }}>Create another ad</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ═══ FORM ═══════════════════════════════════════════════════════════════
  const STEPS = ["Your business", "Link & details", "Review & pay"];

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 8, marginBottom: 18 }}>
          <Text style={{ fontFamily: fonts.black, fontSize: 22, color: C.dark, letterSpacing: -0.5 }}>Advertise your business</Text>
          <Text style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 19 }}>
            Get real PromoEarn users to visit, follow and sign up for your business.
          </Text>
        </View>

        {/* Stats */}
        <View style={{ backgroundColor: "#0F172A", borderRadius: 20, padding: 18, marginBottom: 20, flexDirection: "row", overflow: "hidden" }}>
          <View style={{ position: "absolute", width: 160, height: 160, borderRadius: 80, backgroundColor: C.blue, opacity: 0.15, top: -40, right: -30 }} />
          {[["10K+", "Active users"], ["95%", "Task rate"], ["24h", "Go live"]].map(([v, l], i) => (
            <View key={i} style={{ flex: 1, alignItems: "center", borderRightWidth: i < 2 ? 1 : 0, borderRightColor: "rgba(255,255,255,0.1)" }}>
              <Text style={{ fontFamily: fonts.black, fontSize: 21, color: "#FFF" }}>{v}</Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>{l}</Text>
            </View>
          ))}
        </View>

        {/* Step bar */}
        <View style={{ flexDirection: "row", gap: 6, marginBottom: 6 }}>
          {STEPS.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: step > i ? C.blue : C.border }} />
          ))}
        </View>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: C.blue, marginBottom: 18 }}>
          Step {step} of 3 · {STEPS[step - 1]}
        </Text>

        {/* ─── STEP 1 ─── */}
        {step === 1 && (
          <View>
            <Field C={C} label="Business name *" placeholder="e.g. Ada's Kitchen" value={form.brandName} onChange={(v) => set("brandName", v)} />
            <Field C={C} label="Contact email *" placeholder="you@business.com" value={form.contactEmail} onChange={(v) => set("contactEmail", v)} keyboardType="email-address" hint="We'll send updates about your ad here" />

            <Text style={[S.label, { color: C.muted }]}>Business category *</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              {CATEGORIES.map((c) => <Chip key={c} C={C} label={c} on={category === c} onPress={() => setCategory(c)} />)}
            </View>

            <Field C={C} label="One-line pitch (optional)" placeholder="e.g. Fresh jollof delivered in 30 minutes" value={form.pitch} onChange={(v) => set("pitch", v.slice(0, 90))} hint={`${form.pitch.length}/90`} />

            <Text style={[S.label, { color: C.muted }]}>What do you want people to do? *</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 6 }}>
              {GOALS.map((g) => {
                const on = goal === g.key;
                return (
                  <TouchableOpacity key={g.key} onPress={() => setGoal(g.key)} activeOpacity={0.85}
                    style={{ width: g.key === "custom" ? "100%" : "48%", borderRadius: 14, padding: 12, gap: 6, backgroundColor: on ? g.color + "14" : C.card, borderWidth: on ? 2 : 1.5, borderColor: on ? g.color : C.border }}>
                    <Text style={{ fontSize: 22 }}>{g.icon}</Text>
                    <Text style={{ fontFamily: on ? fonts.bold : fonts.semibold, fontSize: 13, color: on ? g.color : C.dark }}>{g.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {goalMeta && <Text style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>{goalMeta.desc}</Text>}
          
            {goal === "custom" && (
  <Field C={C} label="What do you want people to do? *"
    placeholder="e.g. Join my Telegram group, then screenshot it"
    value={customGoal} onChange={(v) => setCustomGoal(v.slice(0, 200))} multi
    hint={`${customGoal.length}/200 · Our team will review this before your ad goes live`} />
)}

            <Field C={C} label={`How many people? * (min ${MIN_SLOTS})`} placeholder={`e.g. 500`} value={form.slots}
              onChange={(v) => set("slots", v.replace(/[^0-9]/g, ""))} keyboardType="numeric"
              error={form.slots && !slotsOk ? `Minimum is ${MIN_SLOTS}` : null} hint="Each person completes your task once" />

            {quote && (
              <View style={{ backgroundColor: C.goldSoft, borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1.5, borderColor: "#FDE68A" }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: C.dark, marginBottom: 8 }}>⚡ Price preview</Text>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 13, color: C.muted }}>{slotsNum.toLocaleString()} people</Text>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontFamily: fonts.black, fontSize: 20, color: C.blue }}>{money(quote.shown)}</Text>
                    <Text style={{ fontSize: 11, color: C.muted }}>≈ {naira(quote.shown)}</Text>
                  </View>
                </View>
              </View>
            )}

            <Btn C={C} label="Continue →" disabled={!step1Ok} onPress={() => setStep(2)} />
          </View>
        )}

        {/* ─── STEP 2 ─── */}
        {step === 2 && (
          <View>
            <Text style={[S.label, { color: C.muted }]}>Where should people go? *</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
              {PLATFORMS.map((p) => <Chip key={p} C={C} label={p} on={platform === p} onPress={() => setPlatform(p)} />)}
            </View>
            <Field C={C} label="Link *" placeholder={platform === "WhatsApp" ? "wa.me/234xxxxxxxxxx" : "yourbusiness.com or instagram.com/yourpage"}
              value={form.link} onChange={(v) => set("link", v)} keyboardType="url" hint="Make sure the link works and is public" />
            <Field C={C} label="Instructions for users (optional)" placeholder="e.g. Open the link, tap Follow, then like our latest post" value={form.description} onChange={(v) => set("description", v)} multi />

            <Text style={[S.label, { color: C.muted }]}>Photos or videos (optional)</Text>
            {media.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
                {media.map((f, i) => (
                  <View key={i} style={{ width: 76, height: 76 }}>
                    {f.isVideo ? (
                      <View style={{ width: 76, height: 76, borderRadius: 12, backgroundColor: "#0F172ACC", alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 22 }}>🎬</Text>
                      </View>
                    ) : (
                      <Image source={{ uri: f.uri }} style={{ width: 76, height: 76, borderRadius: 12 }} resizeMode="cover" />
                    )}
                    <TouchableOpacity onPress={() => setMedia((p) => p.filter((_, j) => j !== i))}
                      style={{ position: "absolute", top: -5, right: -5, width: 20, height: 20, borderRadius: 10, backgroundColor: C.red, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ color: "#FFF", fontSize: 11, fontWeight: "800" }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
            <TouchableOpacity onPress={pickMedia} activeOpacity={0.85}
              style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 2, borderColor: C.border, borderStyle: "dashed", padding: media.length ? 14 : 22, alignItems: "center", marginBottom: 16 }}>
              <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: C.muted }}>
                {media.length ? "Add more" : "🖼️  Add photos or videos"}
              </Text>
            </TouchableOpacity>

            <Field C={C} label="Notes for our team (optional)" placeholder="Anything we should know?" value={form.notes} onChange={(v) => set("notes", v)} multi />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Btn C={C} label="← Back" ghost onPress={() => setStep(1)} />
              <Btn C={C} label="Review →" flex disabled={!step2Ok} onPress={() => setStep(3)} />
            </View>
          </View>
        )}

        {/* ─── STEP 3 ─── */}
        {step === 3 && (
          <View>
            <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.border, marginBottom: 14 }}>
              <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: C.dark, marginBottom: 12 }}>Your ad</Text>
              {[
                ["Business", form.brandName],
                ["Category", category],
                ["Goal", goal === "custom" ? `Custom: ${customGoal.trim()}` : goalMeta?.label],
                ["People", slotsNum.toLocaleString()],
                ["Link", normalizeLink(form.link).replace(/^https?:\/\//, "")],
                ["Contact", form.contactEmail],
              ].map(([l, v], i, a) => (
                <View key={l} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 9, borderBottomWidth: i < a.length - 1 ? 1 : 0, borderBottomColor: C.border }}>
                  <Text style={{ fontSize: 13, color: C.muted }}>{l}</Text>
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: C.dark, flex: 1, textAlign: "right", marginLeft: 12 }} numberOfLines={1}>{v}</Text>
                </View>
              ))}
            </View>

            {quote && (
              <View style={{ backgroundColor: C.blueSoft, borderRadius: 14, padding: 16, marginBottom: 14, borderWidth: 1.5, borderColor: "#BFDBFE" }}>
                {quote && (
  <View style={{ marginBottom: 14 }}>
    <Text style={[S.label, { color: C.muted }]}>Pay with</Text>
    {[
      {
        key: "balance", icon: "👛", title: "Wallet balance",
        sub: canUseBalance
          ? `Available: ${money(balance)}`
          : `Available: ${money(balance)} · need ${money(quote.shown - balance)} more`,
        disabled: !canUseBalance,
      },
      { key: "flutterwave", icon: "💳", title: "Card / bank transfer", sub: "Secure payment by Flutterwave" },
    ].map((o) => {
      const on = effectivePay === o.key;
      return (
        <TouchableOpacity
          key={o.key}
          disabled={o.disabled}
          onPress={() => setPayWith(o.key)}
          activeOpacity={0.85}
          style={{
            flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
            borderRadius: 14, marginBottom: 8, opacity: o.disabled ? 0.5 : 1,
            borderWidth: on ? 2 : 1.5, borderColor: on ? C.blue : C.border,
            backgroundColor: on ? C.blueSoft : C.card,
          }}
        >
          <Text style={{ fontSize: 22 }}>{o.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: C.dark }}>{o.title}</Text>
            <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{o.sub}</Text>
          </View>
          {on && <Text style={{ color: C.blue, fontSize: 18 }}>✓</Text>}
        </TouchableOpacity>
      );
    })}
  </View>
)}
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: C.dark }}>Total to pay</Text>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontFamily: fonts.black, fontSize: 22, color: C.blue }}>{money(quote.shown)}</Text>
                    <Text style={{ fontSize: 11, color: C.muted }}>≈ {naira(quote.shown)}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>Refunded to your balance if your ad is rejected.</Text>
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Btn C={C} label="← Back" ghost onPress={() => setStep(2)} />
              <Btn C={C} label={effectivePay === "balance" ? "👛 Pay from balance" : "🚀 Submit & pay"} flex loading={submitting} disabled={submitting} onPress={confirmAndSubmit} />
            </View>
            <Text style={{ fontSize: 11, color: C.muted, textAlign: "center", marginTop: 10 }}>
              By submitting you agree to our advertising terms.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* ─── PAYMENT ─── */}
      <Modal visible={!!pay} animationType="slide" transparent onRequestClose={() => setPay(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, height: "90%" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: C.border }}>
              <Text style={{ fontFamily: fonts.black, fontSize: 18, color: C.dark }}>Pay for your ad</Text>
              {payStep !== "verifying" && (
                <TouchableOpacity onPress={() => { setPay(null); setPayError(""); }}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 18, color: C.muted }}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {pay && payStep === "verifying" && (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="large" color={C.blue} />
                <Text style={{ marginTop: 12, color: C.muted }}>Confirming your payment…</Text>
              </View>
            )}

            {pay && payStep === "checkout" && Platform.OS !== "web" && (
              <>
                <WebView
                  source={{ uri: pay.url }}
                  style={{ flex: 1 }}
                  startInLoadingState
                  onNavigationStateChange={(nav) => {
                    if (nav?.url && nav.url.includes("payment-success")) verifyPayment();
                  }}
                />
                {!!payError && <Text style={{ color: C.red, textAlign: "center", paddingHorizontal: 16, paddingTop: 8, fontSize: 12 }}>{payError}</Text>}
                <TouchableOpacity onPress={verifyPayment}
                  style={{ margin: 16, backgroundColor: C.blue, borderRadius: 14, height: 52, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#FFF", fontFamily: fonts.bold, fontSize: 15 }}>I've completed payment</Text>
                </TouchableOpacity>
              </>
            )}

            {pay && payStep === "checkout" && Platform.OS === "web" && (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
                <Text style={{ textAlign: "center", color: C.muted, marginBottom: 16, lineHeight: 20 }}>
                  Complete your payment in the tab that opened, then tap below.
                </Text>
                {!!payError && <Text style={{ color: C.red, textAlign: "center", marginBottom: 12, fontSize: 12 }}>{payError}</Text>}
                <TouchableOpacity onPress={verifyPayment}
                  style={{ backgroundColor: C.blue, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 }}>
                  <Text style={{ color: "#FFF", fontFamily: fonts.bold }}>I've completed payment</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

// ── Small building blocks ───────────────────────────────────────────────────
function Field({ C, label, placeholder, value, onChange, multi, hint, error, keyboardType }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[S.label, { color: C.muted }]}>{label}</Text>
      <View style={[
        S.box,
        { backgroundColor: C.card, borderColor: error ? C.red : C.border },
        multi ? { paddingVertical: 12, alignItems: "flex-start" } : { height: 50 },
      ]}>
        <TextInput
          style={{ flex: 1, fontFamily: fonts.medium, fontSize: 14, color: C.dark, minHeight: multi ? 80 : undefined, textAlignVertical: multi ? "top" : "center" }}
          placeholder={placeholder}
          placeholderTextColor={C.slate}
          value={value}
          onChangeText={onChange}
          multiline={multi}
          keyboardType={keyboardType || "default"}
          autoCapitalize={keyboardType === "email-address" || keyboardType === "url" ? "none" : "sentences"}
        />
      </View>
      {!!error && <Text style={{ fontSize: 11, color: C.red, marginTop: 4 }}>⚠ {error}</Text>}
      {!error && !!hint && <Text style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{hint}</Text>}
    </View>
  );
}

function Chip({ C, label, on, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85}
      style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, backgroundColor: on ? C.blue : C.card, borderColor: on ? C.blue : C.border }}>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: on ? "#FFF" : C.muted }}>{label}</Text>
    </TouchableOpacity>
  );
}

function Btn({ C, label, onPress, disabled, flex, ghost, loading }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} activeOpacity={0.85}
      style={[
        S.btn,
        flex && { flex: 1 },
        ghost
          ? { backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 22 }
          : { backgroundColor: C.blue, opacity: disabled ? 0.45 : 1 },
      ]}>
      {loading ? <ActivityIndicator color="#FFF" /> : (
        <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: ghost ? C.dark : "#FFF" }}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const S = StyleSheet.create({
  label: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  box:   { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14 },
  btn:   { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});