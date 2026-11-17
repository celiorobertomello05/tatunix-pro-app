import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Aviso, Botao, BotaoConfirmar, Carregando, Cartao, Selo, Txt } from "../../../shared/ui";
import { PLANOS, diasParaVencer } from "../../acesso/domain/acesso";
import type { EstudioResumo } from "../../../shared/domain/models";
import * as cadastros from "../services/cadastrosService";
import { spacing } from "../../../shared/theme";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarData } from "../../../shared/utils/validation";
import { useMensagens } from "../../../shared/hooks/useMensagens";
import { DetalhesEstudio } from "../components/DetalhesEstudio";
import { NovoEstudio } from "../components/NovoEstudio";

/** SUPER_ADMIN: cadastra estúdios (com o admin), renova licença, muda plano, bloqueia e reseta senha. */
export default function EstudiosScreen() {
  const [estudios, setEstudios] = useState<EstudioResumo[] | null>(null);
  const { erro, setErro, aviso, setAviso, executar: executarAcao } = useMensagens();
  const [criando, setCriando] = useState(false);

  const buscar = useCallback(() => {
    cadastros.listarEstudios().then(setEstudios, (e) => setErro(mensagemAmigavel(e)));
  }, [setErro]);
  useEffect(buscar, [buscar]);

  const executar = (acao: () => Promise<unknown>, sucesso?: string) => executarAcao(acao, sucesso, buscar);

  if (!estudios && !erro) return <Carregando />;
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: spacing.md }}>
        <Txt variante="pagina">Estúdios</Txt>
        {!criando ? (
          <View style={{ minWidth: 160 }}>
            <Botao titulo="Novo estúdio" onPress={() => setCriando(true)} />
          </View>
        ) : null}
      </View>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <Aviso texto={aviso} tom="success" /> : null}
      {criando ? (
        <NovoEstudio
          aoCancelar={() => setCriando(false)}
          aoCriar={() => {
            setCriando(false);
            setAviso("Estúdio e conta do administrador criados.");
            buscar();
          }}
        />
      ) : null}
      {(estudios ?? []).map((e) => {
        const dias = diasParaVencer(e.dataVencimento, hoje);
        const tom: Tom = !e.ativo || (dias !== null && dias < 0) ? "danger" : dias !== null && dias <= 7 ? "warning" : "success";
        return (
          <Cartao key={e.id}>
            <Txt variante="subtitulo">{e.nome}</Txt>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
              <Selo texto={PLANOS[e.tier].nome} tom="info" />
              <Selo texto={`${e.periodicidade ?? "sem periodicidade"}`} />
              <Selo texto={`até ${e.limiteTatuadores} tatuador(es)`} />
              <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} />
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", marginTop: spacing.xs }}>
              <BotaoConfirmar
                titulo="Renovar licença"
                confirmacao={`Renovar por mais um período ${e.periodicidade?.toLowerCase() ?? ""}?`}
                onConfirm={() => void executar(() => cadastros.renovarLicenca(e.id), `Licença de ${e.nome} renovada.`)}
              />
              <BotaoConfirmar
                titulo={e.ativo ? "Bloquear" : "Ativar"}
                confirmacao={e.ativo ? "Todos do estúdio perdem o acesso na hora." : "Liberar o acesso do estúdio?"}
                onConfirm={() =>
                  void executar(() => cadastros.definirStatusEstudio(e.id, !e.ativo), e.ativo ? "Estúdio bloqueado." : "Estúdio ativado.")
                }
              />
            </View>
            <DetalhesEstudio estudio={e} executar={executar} />
          </Cartao>
        );
      })}
      {estudios && estudios.length === 0 ? <Txt>Nenhum estúdio cadastrado ainda.</Txt> : null}
    </>
  );
}
