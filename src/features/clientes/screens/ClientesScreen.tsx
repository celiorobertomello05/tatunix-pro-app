import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Aviso, Botao, Campo, Carregando, Cartao, Txt } from "../../../shared/ui";
import * as clientes from "../services/clientesService";
import type { Cliente } from "../services/clientesService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { FichaCliente } from "../components/FichaCliente";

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
        <Txt variante="pagina">Clientes</Txt>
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
