import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoConfirmar, BotaoPequeno, Campo, Carregando, Cartao, Indicador, Opcoes, Txt } from "../../components/ui";
import { partesSP } from "../../domain/agenda";
import * as apoio from "../../services/apoioService";
import type { Avaliacao, PosicaoRanking, SessaoAvaliavel } from "../../services/apoioService";
import { useApp } from "../../store/AppStore";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { formatarData } from "../../utils/validation";

const estrelas = (n: number) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

interface Dados {
  avaliacoes: Avaliacao[];
  ranking: PosicaoRanking[];
  pendentes: SessaoAvaliavel[];
}

/** ADMIN registra avaliações de sessões concluídas; todos veem o ranking; o tatuador vê as próprias. */
export default function AvaliacoesScreen() {
  const { acesso } = useApp();
  const admin = acesso?.perfil === "ADMIN";
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const buscar = useCallback(() => {
    Promise.all([apoio.listarAvaliacoes(), apoio.rankingAvaliacoes(), admin ? apoio.sessoesAvaliaveis() : Promise.resolve([])]).then(
      ([avaliacoes, ranking, pendentes]) => {
        setDados({ avaliacoes, ranking, pendentes });
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, [admin]);
  useEffect(buscar, [buscar]);

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setAviso(null);
    try {
      await acao();
      setAviso(sucesso);
      buscar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
    }
  }

  if (!dados && !erro) return <Carregando />;
  const lista = dados?.avaliacoes ?? [];
  const media = lista.length ? lista.reduce((s, a) => s + a.nota, 0) / lista.length : 0;

  return (
    <>
      <Txt variante="subtitulo">{admin ? "Avaliações" : "Minhas avaliações"}</Txt>
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        <Indicador
          titulo={admin ? "Média do estúdio" : "Minha média"}
          valor={lista.length ? media.toFixed(2) : "—"}
          detalhe={`${lista.length} avaliação(ões)`}
        />
      </View>

      {admin && dados && dados.pendentes.length > 0 ? (
        <Cartao style={{ gap: spacing.md }}>
          <Txt variante="subtitulo">Sessões para avaliar</Txt>
          {dados.pendentes.slice(0, 10).map((s) => (
            <NovaAvaliacao
              key={s.agendamentoId}
              sessao={s}
              aoSalvar={(nota, comentario) =>
                executar(() => apoio.registrarAvaliacao(s.agendamentoId, nota, comentario), "Avaliação registrada.")
              }
            />
          ))}
        </Cartao>
      ) : null}

      <Cartao>
        <Txt variante="subtitulo">Ranking de tatuadores</Txt>
        {dados?.ranking.length === 0 ? <Txt>Sem avaliações ainda.</Txt> : null}
        {(dados?.ranking ?? []).map((r, i) => (
          <View key={r.tatuadorId} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
            <Txt cor={colors.text}>
              {i + 1}. {r.nome}
            </Txt>
            <Txt cor={colors.primary}>
              {estrelas(r.media)} {r.media.toFixed(2)} ({r.total})
            </Txt>
          </View>
        ))}
      </Cartao>

      <Cartao>
        <Txt variante="subtitulo">Comentários</Txt>
        {lista.length === 0 ? <Txt>Nenhuma avaliação.</Txt> : null}
        {lista.map((a) => (
          <View key={a.id} style={{ gap: 2, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Txt cor={colors.primary}>
              {estrelas(a.nota)} <Txt variante="legenda">{formatarData(a.criadoEm)}</Txt>
            </Txt>
            <Txt variante="rotulo" cor={colors.text}>
              {a.clienteNome}
              {admin ? ` · ${a.tatuadorNome}` : ""}
            </Txt>
            {a.comentario ? <Txt>{a.comentario}</Txt> : null}
            {admin ? (
              <BotaoConfirmar
                titulo="Remover"
                confirmacao="Remover avaliação?"
                onConfirm={() => void executar(() => apoio.removerAvaliacao(a.id), "Avaliação removida.")}
              />
            ) : null}
          </View>
        ))}
      </Cartao>
    </>
  );
}

function NovaAvaliacao({ sessao, aoSalvar }: { sessao: SessaoAvaliavel; aoSalvar: (nota: number, comentario: string) => Promise<void> }) {
  const [aberta, setAberta] = useState(false);
  const [nota, setNota] = useState("5");
  const [comentario, setComentario] = useState("");
  const { data, hora } = partesSP(sessao.inicio);

  return (
    <View style={{ gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
      <Txt cor={colors.text}>
        {formatarData(data)} {hora} · {sessao.clienteNome} com {sessao.tatuadorNome}
      </Txt>
      {!aberta ? (
        <BotaoPequeno titulo="Avaliar" tom="primary" onPress={() => setAberta(true)} />
      ) : (
        <>
          <Opcoes
            rotulo="Nota"
            opcoes={["1", "2", "3", "4", "5"].map((n) => ({ valor: n, texto: `${n} ★` }))}
            valor={nota}
            aoMudar={setNota}
          />
          <Campo rotulo="Comentário do cliente (opcional)" value={comentario} onChangeText={setComentario} multiline maxLength={500} />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <BotaoPequeno titulo="Registrar" tom="primary" onPress={() => void aoSalvar(Number(nota), comentario)} />
            <BotaoPequeno titulo="Cancelar" onPress={() => setAberta(false)} />
          </View>
        </>
      )}
    </View>
  );
}
