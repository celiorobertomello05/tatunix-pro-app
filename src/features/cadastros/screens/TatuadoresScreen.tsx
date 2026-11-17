import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, BotaoConfirmar, BotaoPequeno, Carregando, Cartao, Selo, Txt } from "../../../shared/ui";
import * as cadastros from "../services/cadastrosService";
import type { Tatuador } from "../services/cadastrosService";
import * as contas from "../services/contasService";
import { colors, spacing } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { useMensagens } from "../../../shared/hooks/useMensagens";
import { AcessoTatuador } from "../components/AcessoTatuador";
import { FormTatuador } from "../components/FormTatuador";

/** ADMIN: cadastro de tatuadores, comissão, cor na agenda e acesso ao sistema. */
export default function TatuadoresScreen() {
  const [lista, setLista] = useState<Tatuador[] | null>(null);
  const { erro, setErro, aviso, executar: executarAcao } = useMensagens();
  const [editando, setEditando] = useState<Tatuador | "novo" | null>(null);

  const buscar = useCallback(() => {
    cadastros.listarTatuadores().then(setLista, (e) => setErro(mensagemAmigavel(e)));
  }, [setErro]);
  useEffect(buscar, [buscar]);

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

  if (!lista && !erro) return <Carregando />;
  const ativos = (lista ?? []).filter((t) => t.ativo).length;

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <View>
          <Txt variante="pagina">Profissionais</Txt>
          <Txt variante="legenda">{ativos} ativo(s)</Txt>
        </View>
        {!editando ? (
          <View style={{ minWidth: 170 }}>
            <Botao titulo="Novo tatuador" onPress={() => setEditando("novo")} />
          </View>
        ) : null}
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {editando ? (
        <FormTatuador
          tatuador={editando === "novo" ? null : editando}
          aoCancelar={() => setEditando(null)}
          aoSalvar={async (dados) => {
            const id = editando === "novo" ? null : editando.id;
            const ok = await executar(() => cadastros.salvarTatuador(id, dados), id ? "Tatuador atualizado." : "Tatuador cadastrado.");
            if (ok) setEditando(null);
          }}
        />
      ) : null}
      {(lista ?? []).map((t) => (
        <Cartao key={t.id} style={!t.ativo ? { opacity: 0.6 } : undefined}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.corAgenda ?? colors.primary }} />
            <Txt variante="subtitulo">{t.nome}</Txt>
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {t.especialidade ? <Selo texto={t.especialidade} /> : null}
            <Selo texto={`Comissão ${t.percentualComissao ?? 0}%`} tom="primary" />
            <Selo texto={t.usuarioId ? "Com acesso" : "Sem acesso"} tom={t.usuarioId ? "success" : "neutral"} />
            {!t.ativo ? <Selo texto="Desligado" tom="danger" /> : null}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", marginTop: spacing.xs }}>
            {t.ativo ? <BotaoPequeno titulo="Editar" onPress={() => setEditando(t)} /> : null}
            {t.ativo ? (
              <BotaoConfirmar
                titulo="Desligar"
                confirmacao={t.usuarioId ? "Bloqueia o login e encerra as sessões." : "Remover da lista de ativos?"}
                onConfirm={() => void executar(() => contas.desligarTatuador(t.id), `${t.nome} foi desligado.`)}
              />
            ) : (
              <BotaoConfirmar
                titulo="Reativar"
                confirmacao="Conta no limite do plano."
                onConfirm={() => void executar(() => contas.reativarTatuador(t.id), `${t.nome} foi reativado.`)}
              />
            )}
          </View>
          {t.ativo ? <AcessoTatuador tatuador={t} executar={executar} /> : null}
        </Cartao>
      ))}
      {lista && lista.length === 0 ? <Txt>Nenhum tatuador cadastrado ainda.</Txt> : null}
    </>
  );
}
