/**
 * CommunityPopup.jsx — PromoEarn
 * Modal prompting users to join WhatsApp/Telegram community.
 * Drop this file into your Screens/ or components/ folder.
 */

import { useEffect, useRef } from "react";
import { BlurView } from "expo-blur";
import {
  Modal, View, Text, TouchableOpacity, Linking, StyleSheet, Animated,
} from "react-native";
import Svg, { Path, Circle, Line } from "react-native-svg";

const BLUE  = "#1A56DB";
const GREEN = "#16A34A";
const DARK  = "#0F172A";
const WHITE = "#FFFFFF";

// Replace these with your real invite links
const WHATSAPP_LINK = "https://whatsapp.com/channel/0029VbCdoLV3wtbI99MIvv1N";
const BANNER_TITLE = "🎄 DECEMBER SPECIAL 🎆";
const BANNER_SUB   = "Happy New Year, PromoEarn family! 🥳";
const BANNER_OFFER = "Big things are coming in the new year";
// const TELEGRAM_LINK = "https://t.me/promoearnhub";

const Icon = {
  X: ({ size = 16, color = "#94A3B8" }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <Line x1="18" y1="6" x2="6" y2="18" /><Line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  ),
  ChevronRight: ({ size = 16, color = WHITE }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 18l6-6-6-6" />
    </Svg>
  ),
  Bubble: ({ size = 26, color = "#EF4444" }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
    </Svg>
  ),
};

export default function CommunityPopup({ visible, onClose }) {
  const scale = useRef(new Animated.Value(0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const pulse = useRef(new Animated.Value(0)).current;

useEffect(() => {
  const loop = Animated.loop(
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
    ])
  );
  loop.start();
  return () => loop.stop();
}, []);

const float = useRef(new Animated.Value(0)).current;

useEffect(() => {
  const loop = Animated.loop(
    Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1400, useNativeDriver: true }),
    ])
  );
  loop.start();
  return () => loop.stop();
}, []);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 8 }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      scale.setValue(0.9);
      opacity.setValue(0);
    }
  }, [visible]);

  const openLink = (url) => Linking.openURL(url).catch(() => {});

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <BlurView intensity={40} tint="dark" style={s.overlay}>
        <Animated.View style={[s.card, { opacity, transform: [{ scale }] }]}>
          <TouchableOpacity style={s.closeBtn} onPress={onClose} activeOpacity={0.7}>
            <Icon.X size={16} color="#FFFFFF" />
          </TouchableOpacity>
  
          <View style={s.banner}>
  <View style={[s.blob, { backgroundColor: "#F59E0B", top: -50, left: -40, width: 170, height: 170 }]} />
  <View style={[s.blob, { backgroundColor: "#EF4444", bottom: -60, right: -30, width: 180, height: 180 }]} />
  <View style={[s.blob, { backgroundColor: "#8B5CF6", top: -30, right: 30, width: 120, height: 120 }]} />
  <View style={[s.blob, { backgroundColor: "#22D3EE", bottom: -30, left: 30, width: 100, height: 100, opacity: 0.35 }]} />

  {/* floating emojis */}
  <Animated.Text style={[s.spark, { top: 12, left: 16, fontSize: 24, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }]}>🎄</Animated.Text>
  <Animated.Text style={[s.spark, { top: 14, right: 40, fontSize: 24, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) }] }]}>🎆</Animated.Text>
  <Animated.Text style={[s.spark, { bottom: 16, left: 24, fontSize: 22, opacity: pulse }]}>✨</Animated.Text>
  <Animated.Text style={[s.spark, { bottom: 18, right: 22, fontSize: 22, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }) }]}>🎉</Animated.Text>
  <Animated.Text style={[s.spark, { top: 64, left: 8, fontSize: 16, opacity: pulse }]}>⭐</Animated.Text>
  <Animated.Text style={[s.spark, { top: 70, right: 10, fontSize: 16, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.2] }) }]}>⭐</Animated.Text>

  <Animated.View style={[s.tag, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }]}>
    <Text style={s.tagText}>🔥 NEW YEAR 🔥</Text>
  </Animated.View>

  <Animated.Text style={[s.bannerTitle, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
    {BANNER_TITLE}
  </Animated.Text>
  <Text style={s.bannerSub}>{BANNER_SUB}</Text>

  <View style={s.offerPill}>
    <Text style={s.bannerOffer}>{BANNER_OFFER}</Text>
  </View>
</View>
          <Text style={s.title}>Join the community</Text>
          <Text style={s.subtitle}>
            For more info join our WhatsApp channel and get instant updates directly.
          </Text>
  
          <TouchableOpacity
            style={[s.linkBtn, s.whatsappBtn]}
            onPress={() => openLink(WHATSAPP_LINK)}
            activeOpacity={0.85}
          >
            <Text style={[s.linkText, { color: GREEN }]}>WhatsApp Channel</Text>
            <Icon.ChevronRight color={GREEN} />
          </TouchableOpacity>
  
          <Text style={s.footer}>Already joined over 10k+ earners</Text>
        </Animated.View>
      </BlurView>
    </Modal>
  );

}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: WHITE,
    borderRadius: 24,
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: { marginBottom: 16 },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  iconDot: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: GREEN,
    borderWidth: 3,
    borderColor: WHITE,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: DARK,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13.5,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 22,
    paddingHorizontal: 4,
  },
  linkBtn: {
    width: "100%",
    height: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  whatsappBtn: { backgroundColor: "#F0FDF4" },
  // telegramBtn: { backgroundColor: "#EEF4FF" },
  linkText: { fontSize: 15, fontWeight: "700" },
  footer: {
    fontSize: 12,
    color: "#94A3B8",
    fontStyle: "italic",
    marginTop: 4,
  },
  banner: {
    width: "100%",
    borderRadius: 22,
    backgroundColor: "#6B1038",
    paddingVertical: 34,
    paddingHorizontal: 18,
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 20,
    minHeight: 210,
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FACC15",
    shadowColor: "#FACC15",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 16,
    elevation: 12,
  },
  blob: { position: "absolute", borderRadius: 999, opacity: 0.6 },
  spark: { position: "absolute" },
  tag: {
    backgroundColor: "#FACC15",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 24,
    marginBottom: 14,
  },
  tagText: { fontSize: 13, fontWeight: "900", color: "#6B1038", letterSpacing: 1.5 },
  bannerTitle: {
    fontSize: 25,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 0.5,
    textShadowColor: "rgba(250,204,21,0.9)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  bannerSub: { fontSize: 15, fontWeight: "800", color: "#FDE68A", marginTop: 8, textAlign: "center" },
  offerPill: {
    marginTop: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  bannerOffer: { fontSize: 13, fontWeight: "700", color: "#FFFFFF", textAlign: "center" },
});
