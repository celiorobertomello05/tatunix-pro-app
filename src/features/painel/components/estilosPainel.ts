import { StyleSheet } from "react-native";
import { colors, fonts, spacing } from "../../../shared/theme";

/** Estilos das tabelas e grades dos painéis (plataforma e estúdio). */
export const styles = StyleSheet.create({
  grade: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  linhaEmpilhada: { flexDirection: "column", alignItems: "flex-start", gap: spacing.sm },
  selosEmpilhados: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cabecalho: { borderTopWidth: 0, paddingVertical: spacing.sm },
  th: { color: colors.text3, fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 1 },
  hora: { color: colors.primary, fontFamily: fonts.bold, fontSize: 14 },
  celula: { color: colors.text2, fontFamily: fonts.regular, fontSize: 13 },
  celulaForte: { color: colors.text, fontFamily: fonts.semibold, fontSize: 13.5 },
  bolinha: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bolinhaTexto: { color: colors.onPrimary, fontFamily: fonts.bold, fontSize: 11 },
});
