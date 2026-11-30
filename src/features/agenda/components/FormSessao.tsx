import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Aviso, Botao, BotaoPequeno, Campo, Carregando, Cartao, Opcoes, Selo, Txt } from "../../../shared/ui";
import { problemaNoHorario } from "../domain/agenda";
import { dataCurta, dataValida, instante, partesSP } from "../../../shared/domain/datas";
import * as agenda from "../services/agendaService";
import type { Sessao } from "../services/agendaService";
import { buscarClientes } from "../../clientes/services/clientesService";
import type { Cliente } from "../../clientes/services/clientesService";
import { colors, spacing } from "../../../shared/theme";
import { useLarguraTela } from "../../../shared/hooks/useLarguraTela";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { numeroOuNulo } from "../../../shared/utils/validation";

export function FormSessao({
  sessao,
  dataInicial,
  admin,
  aoVoltar,
}: {
  sessao: Sessao | null;
  dataInicial: string;
  admin: boolean;
  aoVoltar: (mensagem?: string, data?: string) => void;
}) {
  const { compacto } = useLarguraTela();
  const inicio = sessao ? partesSP(sessao.inicio) : null;
  const fim = sessao ? partesSP(sessao.fim) : null;
  const [tatuadores, setTatuadores] = useState<{ id: string; nome: string; cor: string | null }[] | null>(null);
  const [tatuadorId, setTatuadorId] = useState(sessao?.tatuadorId ?? "");
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(
    sessao ? { id: sessao.clienteId, nome: sessao.clienteNome } : null,
  );
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState<Cliente[]>([]);
  const [data, setData] = useState(inicio?.data ?? dataInicial);
  const [horaInicio, setHoraInicio] = useState(inicio?.hora ?? "10:00");
  const [horaFim, setHoraFim] = useState(fim?.hora ?? "12:00");
  const [valor, setValor] = useState(sessao?.valor?.toString() ?? "");
  const [descricao, setDescricao] = useState(sessao?.descricao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    agenda.tatuadoresAtivos().then(
      (lista) => {
        setTatuadores(lista);
        // TATUADOR só enxerga o próprio cadastro: já fica escolhido.
        setTatuadorId((atual) => atual || lista[0]?.id || "");
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);

  useEffect(() => {
    if (busca.trim().length < 2) return;
    const espera = setTimeout(() => {
      buscarClientes(busca).then((l) => setResultados(l.slice(0, 8)), (e) => setErro(mensagemAmigavel(e)));
    }, 300);
    return () => clearTimeout(espera);
  }, [busca]);

  async function salvar() {
    const v = numeroOuNulo(valor);
    const problema =
      (!tatuadorId && "Escolha o tatuador.") ||
      (!cliente && "Escolha o cliente.") ||
      problemaNoHorario(data, horaInicio, horaFim) ||
      ((Number.isNaN(v) || (v !== null && v < 0)) && "Valor inválido.");
    if (problema || !cliente) {
      setErro(problema || "Escolha o cliente.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await agenda.salvarSessao(sessao?.id ?? null, {
        tatuadorId,
        clienteId: cliente.id,
        inicio: instante(data, horaInicio),
        fim: instante(data, horaFim),
        valor: v,
        descricao,
      });
      aoVoltar(sessao ? "Sessão atualizada." : "Sessão agendada.", data);
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  if (!tatuadores && !erro) return <Carregando />;

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <BotaoPequeno titulo="← Voltar" onPress={() => aoVoltar()} />
        <Txt variante="subtitulo">{sessao ? "Editar sessão" : "Nova sessão"}</Txt>
      </View>
      <Cartao style={{ gap: spacing.md }}>
        {admin && tatuadores ? (
          <Opcoes
            rotulo="Tatuador"
            opcoes={tatuadores.map((t) => ({ valor: t.id, texto: t.nome }))}
            valor={tatuadorId}
            aoMudar={setTatuadorId}
          />
        ) : null}
        {admin && tatuadores?.length === 0 ? <Aviso tom="warning" texto="Cadastre um tatuador antes de agendar." /> : null}

        <Txt variante="rotulo">Cliente</Txt>
        {cliente ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Selo texto={cliente.nome} tom="primary" />
            <BotaoPequeno titulo="Trocar" onPress={() => setCliente(null)} />
          </View>
        ) : (
          <>
            <Campo rotulo="Buscar cliente (nome, telefone ou CPF)" value={busca} onChangeText={setBusca} />
            {resultados.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => {
                  setCliente({ id: c.id, nome: c.nome });
                  setResultados([]);
                  setBusca("");
                }}
                style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
              >
                <Txt cor={colors.text}>{c.nome}</Txt>
                {c.telefone ? <Txt variante="legenda">{c.telefone}</Txt> : null}
              </Pressable>
            ))}
            {busca.trim().length >= 2 && resultados.length === 0 ? (
              <Txt variante="legenda">Nenhum cliente encontrado. Cadastre-o em Clientes.</Txt>
            ) : null}
          </>
        )}

        <Campo rotulo="Data (AAAA-MM-DD)" value={data} onChangeText={setData} keyboardType="numbers-and-punctuation" />
        {dataValida(data) ? <Txt variante="legenda">{dataCurta(data)}</Txt> : null}
        <View style={[{ flexDirection: "row", gap: spacing.md }, compacto ? { flexDirection: "column" } : null]}>
          <View style={compacto ? { width: "100%" } : { flex: 1 }}>
            <Campo rotulo="Início (HH:MM)" value={horaInicio} onChangeText={setHoraInicio} keyboardType="numbers-and-punctuation" />
          </View>
          <View style={compacto ? { width: "100%" } : { flex: 1 }}>
            <Campo rotulo="Fim (HH:MM)" value={horaFim} onChangeText={setHoraFim} keyboardType="numbers-and-punctuation" />
          </View>
        </View>
        <Campo rotulo="Valor (R$)" value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
        <Campo rotulo="Descrição" value={descricao} onChangeText={setDescricao} placeholder="Ex.: fechamento de braço" />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      </Cartao>
    </>
  );
}
