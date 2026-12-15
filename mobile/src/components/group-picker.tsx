import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/lib/theme";

/** Tiêu đề màn hình = tên nhóm; bấm để đổi nhóm khi ở nhiều nhóm. */
export function GroupPicker() {
  const { me, group, setGroupId } = useSession();
  const [open, setOpen] = useState(false);
  const groups = me?.groups ?? [];
  const many = groups.length > 1;

  return (
    <>
      <Pressable disabled={!many} onPress={() => setOpen(true)} style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: 19, fontWeight: "700", flexShrink: 1 }}>
          {group?.name ?? "Streakly"}
        </Text>
        {many && <Ionicons name="chevron-down" size={18} color={colors.muted} />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "#000a", justifyContent: "flex-end" }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: 16, paddingBottom: 40, gap: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>Choose a group</Text>
            {groups.map((g) => (
              <Pressable
                key={g.id}
                onPress={() => {
                  setGroupId(g.id);
                  setOpen(false);
                }}
                style={{ flexDirection: "row", alignItems: "center", padding: 14, borderRadius: radius.md, backgroundColor: g.id === group?.id ? colors.secondary : "transparent" }}
              >
                <Text style={{ color: colors.text, fontSize: 16, flex: 1 }}>{g.name}</Text>
                <Text style={{ color: colors.muted }}>{g.memberCount} {g.memberCount === 1 ? "member" : "members"}</Text>
                {g.id === group?.id && <Ionicons name="checkmark" size={20} color={colors.primary} style={{ marginLeft: 8 }} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
