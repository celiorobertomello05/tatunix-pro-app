import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, BotaoPequeno, Carregando, Cartao, Selo, Txt } from "../../../shared/ui";
import * as apoio from "../services/apoioService";
import type { AlertaSeguranca, RegistroAuditoria } from "../services/apoioService";
import { useApp } from "../../acesso/store/AppStore";
import { colors, spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";

const NOME_ACAO: Record<string, string> = {
  INSERT: "Criou",
  UPDATE: "Alterou",
  DELETE: "Apagou",
  VER_DOCUMENTOS: "Viu CPF/RG",
  CRIAR_ESTUDIO_E_ADMIN: "Criou estúdio e admin",
  CRIAR_ACESSO_TATUADOR: "Criou acesso de tatuador",
  RESETAR_SENHA: "Redefiniu senha",
  DESLIGAR_TATUADOR: "Desligou tatuador",
  REATIVAR_TATUADOR: "Reativou tatuador",
  RESETAR_MFA: "Resetou MFA",
  ROTACIONAR_CHAVE_PII: "Trocou a chave de CPF/RG",
};

const TOM_ACAO: Record<string, Tom> = {
  DELETE: "danger",
  VER_DOCUMENTOS: "warning",
  RESETAR_SENHA: "warning",
  DESLIGAR_TATUADOR: "danger",
  RESETAR_MFA: "warning",
};

/** Log de auditoria: SUPER_ADMIN vê tudo; ADMIN, o do próprio estúdio. Só nomes de campos, nunca valores. */
export default function AuditoriaScreen() {
  const { acesso } = useApp();
  const [lista, setLista] = useState<RegistroAuditoria[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    apoio.logAuditoria().then(setLista, (e) => setErro(mensagemAmigavel(e)));
  }, []);

  return (
    <>
      <Txt variante="pagina">Log de auditoria</Txt>
      <Txt variante="legenda">
        {acesso?.perfil === "SUPER_ADMIN" ? "Todas as ações sensíveis da plataforma." : "Ações sensíveis no seu estúdio."} Últimos 200
        registros; mostra só os nomes dos campos alterados, nunca os valores.
      </Txt>
      {acesso?.perfil === "SUPER_ADMIN" ? <Alertas /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      {!lista && !erro ? <Carregando /> : null}
      <Cartao>
        {lista && lista.length === 0 ? <Txt>Nenhum registro.</Txt> : null}
        {(lista ?? []).map((l) => (
          <View key={l.id} style={{ gap: 2, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", alignItems: "center" }}>
              <Selo texto={NOME_ACAO[l.acao] ?? l.acao} tom={TOM_ACAO[l.acao] ?? "neutral"} />
              <Txt variante="rotulo" cor={colors.text}>{l.tabela}</Txt>
              <Txt variante="legenda">
                {new Date(l.criadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium" })}
              </Txt>
            </View>
            <Txt variante="legenda">
              {l.usuarioNome}
              {l.perfil ? ` (${l.perfil})` : ""}
              {l.campos?.length ? ` · campos: ${l.campos.join(", ")}` : ""}
            </Txt>
          </View>
        ))}
      </Cartao>
    </>
  );
}

const TOM_GRAVIDADE: Record<AlertaSeguranca["gravidade"], Tom> = { INFO: "info", ATENCAO: "warning", CRITICO: "danger" };

/** Alertas abertos (gerados a cada 15 min pelo banco a partir do log). Só o SUPER_ADMIN vê. */
function Alertas() {
  const [alertas, setAlertas] = useState<AlertaSeguranca[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(() => {
    apoio.alertasAbertos().then(setAlertas, (e) => setErro(mensagemAmigavel(e)));
  }, []);
  useEffect(buscar, [buscar]);

  return (
    <Cartao style={{ gap: spacing.sm }}>
      <Txt variante="subtitulo">Alertas de segurança</Txt>
      {erro ? <Aviso texto={erro} /> : null}
      {alertas && alertas.length === 0 ? <Txt>Nenhum alerta aberto.</Txt> : null}
      {(alertas ?? []).map((a) => (
        <View key={a.id} style={{ gap: spacing.xs, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
          <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center", flexWrap: "wrap" }}>
            <Selo texto={a.gravidade} tom={TOM_GRAVIDADE[a.gravidade]} />
            <Txt variante="legenda">
              {new Date(a.criadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}
            </Txt>
          </View>
          <Txt cor={colors.text}>{a.descricao}</Txt>
          <BotaoPequeno
            titulo="Marcar como resolvido"
            onPress={() => void apoio.resolverAlerta(a.id).then(buscar, (e) => setErro(mensagemAmigavel(e)))}
          />
        </View>
      ))}
    </Cartao>
  );
}
