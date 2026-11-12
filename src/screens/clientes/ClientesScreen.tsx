import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Anexos } from "../../components/Anexos";
import {
  Aviso,
  Botao,
  BotaoConfirmar,
  BotaoPequeno,
  Campo,
  Carregando,
  Cartao,
  Selo,
  Txt,
} from "../../components/ui";
import { NOME_STATUS_AGENDA, partesSP } from "../../domain/agenda";
import { cpfValido, dataBrParaIso, dataIsoParaBr, formatarCpf, linkWhatsapp, mascararCpf } from "../../domain/documentos";
import type { Sessao } from "../../services/agendaService";
import { historicoDoCliente } from "../../services/agendaService";
import * as clientes from "../../services/clientesService";
import type { Cliente, DadosCliente } from "../../services/clientesService";
import { colors, spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { emailValido, formatarData, formatarMoeda } from "../../utils/validation";

/** Clientes do estúdio: busca por nome, telefone ou CPF; ficha com documentos e histórico. */
export default function ClientesScreen() {
  const [termo, setTermo] = useState("");
  const [lista, setLista] = useState<Cliente[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aberto, setAberto] = useState<Cliente | "novo" | null>(null);

  const buscar = useCallback((t: string) => {
    clientes.buscarClientes(t).then(
      (l) => {
        setLista(l);
        setErro(null);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }, []);

  useEffect(() => {
    const espera = setTimeout(() => buscar(termo), 300);
    return () => clearTimeout(espera);
  }, [termo, buscar]);

  if (aberto) {
    return (
      <FichaCliente
        cliente={aberto === "novo" ? null : aberto}
        aoVoltar={(mensagem) => {
          setAberto(null);
          setAviso(mensagem ?? null);
          buscar(termo);
        }}
      />
    );
  }

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="subtitulo">Clientes</Txt>
        <View style={{ minWidth: 160 }}>
          <Botao titulo="Novo cliente" onPress={() => setAberto("novo")} />
        </View>
      </View>
      <Campo rotulo="Buscar por nome, telefone ou CPF" value={termo} onChangeText={setTermo} placeholder="Digite para buscar" />
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      {!lista && !erro ? <Carregando /> : null}
      {(lista ?? []).map((c) => (
        <Pressable key={c.id} accessibilityRole="button" onPress={() => setAberto(c)}>
          <Cartao>
            <Txt variante="rotulo" cor={colors.text}>{c.nome}</Txt>
            <Txt variante="legenda">
              {[c.telefone, c.email, c.cidade && `${c.cidade}${c.estado ? `/${c.estado}` : ""}`].filter(Boolean).join(" · ") || "Sem contato"}
            </Txt>
          </Cartao>
        </Pressable>
      ))}
      {lista && lista.length === 0 ? <Txt>Nenhum cliente encontrado.</Txt> : null}
    </>
  );
}

const VAZIO: DadosCliente = {
  nome: "",
  telefone: "",
  email: "",
  dataNascimento: null,
  observacoes: "",
  instagram: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  estado: "",
};

function FichaCliente({ cliente, aoVoltar }: { cliente: Cliente | null; aoVoltar: (mensagem?: string) => void }) {
  const [dados, setDados] = useState<DadosCliente>(cliente ?? VAZIO);
  const [nascimento, setNascimento] = useState(dataIsoParaBr(cliente?.dataNascimento ?? null));
  const [cpf, setCpf] = useState("");
  const [rg, setRg] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const campo = (k: keyof DadosCliente) => (v: string) => setDados({ ...dados, [k]: v });

  async function salvar() {
    const nasc = dataBrParaIso(nascimento);
    const problema =
      (!dados.nome.trim() && "Informe o nome (é o único campo obrigatório).") ||
      (dados.email?.trim() && !emailValido(dados.email) && "E-mail inválido.") ||
      (nasc === "invalida" && "Data de nascimento inválida. Use DD/MM/AAAA.") ||
      (dados.estado?.trim() && !/^[A-Za-z]{2}$/.test(dados.estado.trim()) && "Estado deve ter 2 letras (ex.: SP).") ||
      (cpf.trim() && !cpfValido(cpf) && "CPF inválido.");
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const id = await clientes.salvarCliente(cliente?.id ?? null, { ...dados, dataNascimento: nasc === "invalida" ? null : nasc });
      if (cpf.trim() || rg.trim()) await clientes.definirDocumentos(id, cpf, rg);
      aoVoltar(cliente ? "Cliente atualizado." : "Cliente cadastrado.");
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <BotaoPequeno titulo="← Voltar" onPress={() => aoVoltar()} />
        <Txt variante="subtitulo">{cliente ? cliente.nome : "Novo cliente"}</Txt>
      </View>
      {cliente ? <Contato cliente={cliente} /> : null}
      <Cartao style={{ gap: spacing.md }}>
        <Txt variante="rotulo">Dados</Txt>
        <Campo rotulo="Nome *" value={dados.nome} onChangeText={campo("nome")} />
        <Campo rotulo="Telefone / WhatsApp" value={dados.telefone ?? ""} onChangeText={campo("telefone")} keyboardType="phone-pad" />
        <Campo rotulo="E-mail" value={dados.email ?? ""} onChangeText={campo("email")} autoCapitalize="none" keyboardType="email-address" />
        <Campo rotulo="Instagram" value={dados.instagram ?? ""} onChangeText={campo("instagram")} autoCapitalize="none" />
        <Campo rotulo="Nascimento (DD/MM/AAAA)" value={nascimento} onChangeText={setNascimento} keyboardType="numbers-and-punctuation" />
        <Campo rotulo="Observações" value={dados.observacoes ?? ""} onChangeText={campo("observacoes")} multiline />
        <Txt variante="rotulo">Endereço</Txt>
        <Campo rotulo="CEP" value={dados.cep ?? ""} onChangeText={campo("cep")} keyboardType="number-pad" />
        <Campo rotulo="Logradouro" value={dados.logradouro ?? ""} onChangeText={campo("logradouro")} />
        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Campo rotulo="Número" value={dados.numero ?? ""} onChangeText={campo("numero")} />
          </View>
          <View style={{ flex: 2 }}>
            <Campo rotulo="Complemento" value={dados.complemento ?? ""} onChangeText={campo("complemento")} />
          </View>
        </View>
        <Campo rotulo="Bairro" value={dados.bairro ?? ""} onChangeText={campo("bairro")} />
        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <View style={{ flex: 3 }}>
            <Campo rotulo="Cidade" value={dados.cidade ?? ""} onChangeText={campo("cidade")} />
          </View>
          <View style={{ flex: 1 }}>
            <Campo rotulo="UF" value={dados.estado ?? ""} onChangeText={campo("estado")} autoCapitalize="characters" maxLength={2} />
          </View>
        </View>
        <Txt variante="rotulo">Documentos (guardados cifrados)</Txt>
        {cliente ? <DocumentosAtuais clienteId={cliente.id} /> : null}
        <Campo rotulo={cliente ? "Novo CPF (deixe vazio para manter)" : "CPF"} value={cpf} onChangeText={setCpf} keyboardType="number-pad" />
        <Campo rotulo={cliente ? "Novo RG (deixe vazio para manter)" : "RG"} value={rg} onChangeText={setRg} />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo="Salvar" onPress={() => void salvar()} carregando={enviando} />
      </Cartao>
      {cliente ? (
        <Cartao>
          <Anexos dono={{ tipo: "cliente", id: cliente.id }} tipos={["TERMO", "OUTRO"]} titulo="Documentos e termos" />
        </Cartao>
      ) : null}
      {cliente ? <Historico clienteId={cliente.id} /> : null}
      {cliente ? (
        <Cartao>
          <Txt variante="rotulo">Excluir (LGPD)</Txt>
          <Txt variante="legenda">Apaga nome, contato, endereço e documentos. O histórico de sessões fica como “Cliente removido”.</Txt>
          <BotaoConfirmar
            titulo="Excluir cliente"
            confirmacao="Não dá para desfazer."
            onConfirm={() =>
              void clientes.excluirCliente(cliente.id).then(
                () => aoVoltar("Cliente excluído e dados pessoais apagados."),
                (e) => setErro(mensagemAmigavel(e)),
              )
            }
          />
        </Cartao>
      ) : null}
    </>
  );
}

function Contato({ cliente }: { cliente: Cliente }) {
  const whatsapp = linkWhatsapp(cliente.telefone);
  if (!whatsapp) return null;
  return (
    <View style={{ flexDirection: "row", gap: spacing.sm }}>
      <BotaoPequeno titulo="Abrir WhatsApp" tom="success" onPress={() => void Linking.openURL(whatsapp)} />
    </View>
  );
}

/** CPF/RG ficam ocultos até pedir; cada leitura entra no log de auditoria. */
function DocumentosAtuais({ clienteId }: { clienteId: string }) {
  const [docs, setDocs] = useState<{ cpf: string | null; rg: string | null } | null>(null);
  const [visivel, setVisivel] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function mostrar() {
    clientes.verDocumentos(clienteId).then(
      (d) => {
        setDocs(d);
        setVisivel(true);
      },
      (e) => setErro(mensagemAmigavel(e)),
    );
  }

  if (erro) return <Aviso texto={erro} />;
  if (!visivel) return <BotaoPequeno titulo="Mostrar CPF e RG atuais" onPress={mostrar} />;
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt>CPF: {docs?.cpf ? formatarCpf(docs.cpf) : "não informado"}</Txt>
      <Txt>RG: {docs?.rg ?? "não informado"}</Txt>
      <BotaoPequeno titulo="Ocultar" onPress={() => setVisivel(false)} />
      {docs?.cpf ? <Txt variante="legenda">Na lista aparece como {mascararCpf(docs.cpf)}.</Txt> : null}
    </View>
  );
}

function Historico({ clienteId }: { clienteId: string }) {
  const [sessoes, setSessoes] = useState<Sessao[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    historicoDoCliente(clienteId).then(setSessoes, (e) => setErro(mensagemAmigavel(e)));
  }, [clienteId]);

  return (
    <Cartao>
      <Txt variante="rotulo">Histórico de sessões</Txt>
      {erro ? <Aviso texto={erro} /> : null}
      {!sessoes && !erro ? <Carregando /> : null}
      {sessoes && sessoes.length === 0 ? <Txt>Nenhuma sessão ainda.</Txt> : null}
      {(sessoes ?? []).map((s) => {
        const { data, hora } = partesSP(s.inicio);
        return (
          <View key={s.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm, paddingVertical: spacing.xs }}>
            <Txt>
              {formatarData(data)} {hora} · {s.tatuadorNome}
              {s.descricao ? ` · ${s.descricao}` : ""}
            </Txt>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Selo texto={formatarMoeda(s.valor)} />
              <Selo texto={NOME_STATUS_AGENDA[s.status]} tom={s.status === "CONCLUIDO" ? "success" : "neutral"} />
            </View>
          </View>
        );
      })}
    </Cartao>
  );
}
