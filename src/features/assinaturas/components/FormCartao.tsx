import { View } from "react-native";
import { Campo } from "../../../shared/ui";
import { spacing } from "../../../shared/theme";
import { mascaraCartao, mascaraValidade, soDigitos } from "../domain/assinatura";
import type { DadosCartao } from "../domain/assinatura";

/** Campos do cartão. Os dados ficam só no aparelho; o servidor recebe só os 4 últimos dígitos. */
export function FormCartao({
  dados,
  aoMudar,
  aoEnviar,
}: {
  dados: DadosCartao;
  aoMudar: (d: DadosCartao) => void;
  aoEnviar: () => void;
}) {
  return (
    <View style={{ gap: spacing.md }}>
      <Campo rotulo="Nome no cartão" value={dados.nome} onChangeText={(nome) => aoMudar({ ...dados, nome })} maxLength={60} autoCapitalize="characters" />
      <Campo
        rotulo="Número do cartão"
        value={dados.numero}
        onChangeText={(t) => aoMudar({ ...dados, numero: mascaraCartao(t) })}
        keyboardType="number-pad"
        placeholder="4242 4242 4242 4242"
        autoComplete="off"
      />
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Campo
            rotulo="Validade"
            value={dados.validade}
            onChangeText={(t) => aoMudar({ ...dados, validade: mascaraValidade(t) })}
            keyboardType="number-pad"
            placeholder="MM/AA"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Campo
            rotulo="CVV"
            value={dados.cvv}
            onChangeText={(t) => aoMudar({ ...dados, cvv: soDigitos(t).slice(0, 4) })}
            keyboardType="number-pad"
            secureTextEntry
            autoComplete="off"
            onSubmitEditing={aoEnviar}
          />
        </View>
      </View>
    </View>
  );
}
