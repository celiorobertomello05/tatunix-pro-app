import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Aviso, BotaoPequeno, Carregando, Cartao, Opcoes, Selo, TituloPagina, Txt } from "../../../shared/ui";
import { colors, spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { formatarData, formatarMoeda } from "../../../shared/utils/validation";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { textoLimite } from "../domain/assinatura";
import type { PlanoVenda } from "../domain/assinatura";
import { PagamentosDaAssinatura } from "../components/PagamentosDaAssinatura";
import { assinaturas, planos } from "../services/plataformaService";
import type { AssinaturaEstudio, StatusAssinatura } from "../services/plataformaService";

type Filtro = "TODAS" | StatusAssinatura;

const STATUS: Record<StatusAssinatura, { texto: string; tom: Tom }> = {
  PAGA: { texto: "Paga", tom: "success" },
  CANCELADA: { texto: "Cancelada", tom: "danger" },
  PENDENTE: { texto: "Pendente", tom: "warning" },
};

/** SUPER_ADMIN: planos (só consulta) e assinaturas dos estúdios com seus pagamentos. */
export default function AssinaturasScreen() {
  const [lista, setLista] = useState<AssinaturaEstudio[] | null>(null);
  const [tabela, setTabela] = useState<PlanoVenda[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("TODAS");
  const [aberta, setAberta] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function buscar() {
    return Promise.all([assinaturas(), planos()]).then(
      ([a, p]) => {
        setErro(null);
        setLista(a);
        setTabela(p);
      },
      (e: unknown) => {
        setErro(mensagemAmigavel(e));
        setLista([]);
      },
    );
  }

  useEffect(() => {
    void buscar();
  }, []);

  if (!lista) return <Carregando />;
  const visiveis = filtro === "TODAS" ? lista : lista.filter((a) => a.status === filtro);

  return (
    <View style={{ gap: spacing.lg }}>
      <TituloPagina
        titulo="Assinaturas"
        subtitulo="Planos e pagamentos dos estúdios (pagamento simulado)"
        acao={<BotaoPequeno titulo="Atualizar" onPress={() => void buscar()} />}
      />
      {erro ? <Aviso texto={erro} /> : null}

      <Txt variante="subtitulo">Planos (só consulta)</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        {tabela.map((p) => (
          <Cartao key={p.tier} style={{ minWidth: 180, flexGrow: 1 }}>
            <Txt cor={colors.primary}>{p.nome}</Txt>
            <Txt variante="numero">{formatarMoeda(Number(p.preco_mensal))}/mês</Txt>
            <Txt variante="legenda">até {textoLimite(p.limite_padrao)}</Txt>
          </Cartao>
        ))}
      </View>

      <Txt variante="subtitulo">Assinaturas dos estúdios</Txt>
      <Opcoes<Filtro>
        rotulo="Filtro"
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: "TODAS", texto: `Todas (${lista.length})` },
          { valor: "PENDENTE", texto: "Pendentes" },
          { valor: "PAGA", texto: "Pagas" },
          { valor: "CANCELADA", texto: "Canceladas" },
        ]}
      />
      {visiveis.length === 0 ? <Txt variante="legenda">Nenhuma assinatura neste filtro.</Txt> : null}
      {visiveis.map((a) => (
        <Cartao key={a.id}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAberta(aberta === a.id ? null : a.id)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md }}
          >
            <View style={{ flexShrink: 1, gap: 2 }}>
              <Txt>{a.estudio}</Txt>
              <Txt variante="legenda">
                Plano {a.tier} · {formatarMoeda(a.valor)} · {formatarData(a.criado_em)}
              </Txt>
            </View>
            <Selo texto={STATUS[a.status].texto} tom={STATUS[a.status].tom} />
          </Pressable>
          {aberta === a.id ? <PagamentosDaAssinatura assinaturaId={a.id} /> : null}
        </Cartao>
      ))}
    </View>
  );
}
