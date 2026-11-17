import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Aviso, BotaoPequeno, Carregando, Cartao, Indicador, Opcoes, Txt } from "../../../shared/ui";
import { hojeSP } from "../../../shared/domain/datas";
import { linkWhatsapp } from "../../clientes/domain/documentos";
import { mesDaData } from "../../financeiro/domain/financeiro";
import * as apoio from "../services/apoioService";
import type { Marketing } from "../services/apoioService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarData } from "../../../shared/utils/validation";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** ADMIN: aniversariantes do mês, clientes sem retorno e retenção, com atalho para o WhatsApp. */
export default function MarketingScreen() {
  const [mes, setMes] = useState(String(mesDaData(hojeSP()).mes));
  const [meses, setMeses] = useState("3");
  const [dados, setDados] = useState<Marketing | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(() => {
    apoio.painelMarketing(Number(mes), Number(meses)).then(
      (d) => {
        setDados(d);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [mes, meses]);
  useEffect(buscar, [buscar]);

  return (
    <>
      <Txt variante="pagina">Marketing</Txt>
      {erro ? <Aviso texto={erro} /> : null}
      {!dados && !erro ? <Carregando /> : null}
      {dados ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          <Indicador
            titulo="Retenção"
            valor={`${dados.retencao.percentual.toFixed(0)}%`}
            detalhe={`${dados.retencao.comMaisDeUmaSessao} de ${dados.retencao.clientesAtivos} clientes voltaram`}
          />
          <Indicador titulo="Aniversariantes" valor={String(dados.aniversariantes.length)} detalhe={`em ${MESES[Number(mes) - 1]}`} />
          <Indicador titulo="Sem retorno" valor={String(dados.semRetorno.length)} detalhe={`há ${meses}+ meses ou nunca`} />
        </View>
      ) : null}

      <Cartao style={{ gap: spacing.md }}>
        <Txt variante="subtitulo">Aniversariantes</Txt>
        <Opcoes rotulo="Mês" opcoes={MESES.map((m, i) => ({ valor: String(i + 1), texto: m }))} valor={mes} aoMudar={setMes} />
        {dados && dados.aniversariantes.length === 0 ? <Txt>Ninguém faz aniversário neste mês.</Txt> : null}
        {(dados?.aniversariantes ?? []).map((c) => (
          <Linha key={c.id} nome={c.nome} detalhe={`dia ${c.dia}`} telefone={c.telefone} />
        ))}
      </Cartao>

      <Cartao style={{ gap: spacing.md }}>
        <Txt variante="subtitulo">Clientes sem retorno</Txt>
        <Opcoes
          rotulo="Sem sessão concluída há"
          opcoes={["3", "6", "12"].map((m) => ({ valor: m, texto: `${m} meses` }))}
          valor={meses}
          aoMudar={setMeses}
        />
        {dados && dados.semRetorno.length === 0 ? <Txt>Todos voltaram recentemente.</Txt> : null}
        {(dados?.semRetorno ?? []).map((c) => (
          <Linha
            key={c.id}
            nome={c.nome}
            detalhe={c.ultimaSessao ? `última sessão ${formatarData(c.ultimaSessao)} (${c.dias} dias)` : "nunca concluiu sessão"}
            telefone={c.telefone}
          />
        ))}
      </Cartao>
    </>
  );
}

function Linha({ nome, detalhe, telefone }: { nome: string; detalhe: string; telefone: string | null }) {
  const link = linkWhatsapp(telefone);
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        flexWrap: "wrap",
      }}
    >
      <View>
        <Txt cor={colors.text}>{nome}</Txt>
        <Txt variante="legenda">{detalhe}</Txt>
      </View>
      {link ? <BotaoPequeno titulo="WhatsApp" tom="success" onPress={() => void Linking.openURL(link)} /> : <Txt variante="legenda">sem telefone</Txt>}
    </View>
  );
}
