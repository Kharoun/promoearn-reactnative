import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { apiClient } from "../services/apiClient"; // adjust path if needed

type Phase = "verifying" | "success" | "pending" | "failed";

export default function PaymentSuccess() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const first = (v: any) => (Array.isArray(v) ? v[0] : v);
  const ref    = first(params.tx_ref) || first(params.reference) || first(params.trxref);
  const status = first(params.status);

  const [phase, setPhase]     = useState<Phase>("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (status === "cancelled") {
        setMessage("You cancelled the payment. No money was taken.");
        setPhase("failed");
        return;
      }
      if (!ref) {
        setMessage("No payment reference found. Please contact support.");
        setPhase("failed");
        return;
      }

      // Bank transfers can take a while to confirm, so retry for about 45 seconds
      for (let i = 0; i < 15; i++) {
        if (cancelled) return;
        try {
          const res: any = await apiClient("/payments/check-activation", {
            method: "POST",
            body: { reference: ref },
          });
          if (res?.success && res.data?.isActivated) {
            // TODO: save res.data.user to your stored user here (see note below)
            setPhase("success");
            return;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 3000));
      }

      if (!cancelled) {
        setMessage(
          "We haven't received confirmation yet. If you've paid, your account will activate automatically within a few minutes. Log in again to check."
        );
        setPhase("pending");
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const goHome = () => router.replace("/");

  return (
    <View style={s.container}>
      <View style={s.card}>
        {phase === "verifying" && (
          <>
            <ActivityIndicator size="large" color="#1A56DB" style={{ marginBottom: 20 }} />
            <Text style={s.title}>Verifying Payment...</Text>
            <Text style={s.sub}>Please wait while we confirm your payment.</Text>
          </>
        )}
        {phase === "success" && (
          <>
            <Text style={s.emoji}>🎉</Text>
            <Text style={s.title}>Account Activated!</Text>
            <Text style={s.sub}>Your account is now active. Start earning now!</Text>
            <TouchableOpacity style={s.btn} onPress={goHome} activeOpacity={0.85}>
              <Text style={s.btnTxt}>Start Earning →</Text>
            </TouchableOpacity>
          </>
        )}
        {phase === "pending" && (
          <>
            <Text style={s.emoji}>⏳</Text>
            <Text style={s.title}>Still Processing</Text>
            <Text style={s.sub}>{message}</Text>
            <TouchableOpacity style={s.btn} onPress={goHome} activeOpacity={0.85}>
              <Text style={s.btnTxt}>Continue</Text>
            </TouchableOpacity>
          </>
        )}
        {phase === "failed" && (
          <>
            <Text style={s.emoji}>❌</Text>
            <Text style={s.title}>Payment Not Confirmed</Text>
            <Text style={s.sub}>{message}</Text>
            <TouchableOpacity style={[s.btn, { backgroundColor: "#64748B" }]} onPress={goHome} activeOpacity={0.85}>
              <Text style={s.btnTxt}>Go Back</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFF", alignItems: "center", justifyContent: "center", padding: 32 },
  card: { backgroundColor: "#ffffff", borderRadius: 24, padding: 32, alignItems: "center", width: "100%", maxWidth: 400, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 10 },
  emoji: { fontSize: 48, marginBottom: 16 },
  title: { fontSize: 22, fontWeight: "800", color: "#0F172A", marginBottom: 10, textAlign: "center" },
  sub: { fontSize: 14, color: "#64748B", textAlign: "center", lineHeight: 22, marginBottom: 24 },
  btn: { backgroundColor: "#1A56DB", borderRadius: 14, height: 52, paddingHorizontal: 32, alignItems: "center", justifyContent: "center" },
  btnTxt: { fontSize: 15, fontWeight: "700", color: "#ffffff" },
});