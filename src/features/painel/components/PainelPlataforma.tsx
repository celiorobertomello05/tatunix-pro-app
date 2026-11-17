import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Aviso, Carregando, Cartao, Indicador, Selo, Txt } from "../../../shared/ui";
import { hojeSP } from "../../../shared/domain/datas";
import { PLANOS, diasParaVencer } from "../../acesso/domain/acesso";
import type { EstudioResumo } from "../../../shared/domain/models";
import { listarEstudios } from "../../cadastros/services/cadastrosService";
import { useLarguraTela } from "../../../shared/hooks/useLarguraTela";
import type { Tom } from "../../../shared/theme";
import { mensagemAmigavel } from "../../../shared/utils/errors";
import { formatarData, formatarMoeda } from "../../../shared/utils/validation";
import { styles } from "./estilosPainel";

/** Painel do SUPER_ADMIN: estúdios e licenças. */
export function PainelPlataforma() {
  const { compacto } = useLarguraTela();
  const [estudios, setEstudios] = useState<EstudioResumo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    listarEstudios().then(setEstudios, (e) => setErro(mensagemAmigavel(e)));
  }, []);

  if (erro) return <Aviso texto={erro} />;
  if (!estudios) return <Carregando />;

  const hoje = hojeSP();
  const ativos = estudios.filter((e) => e.ativo).length;
  const vencendo = estudios.filter((e) => {
    const d = diasParaVencer(e.dataVencimento, hoje);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  const receita = estudios.filter((e) => e.ativo).reduce((s, e) => s + PLANOS[e.tier].precoMensal, 0);

  return (
    <>
      <View style={styles.grade}>
        <Indicador titulo="Estúdios" valor={String(estudios.length)} detalhe={`${ativos} ativos`} icone="estudios" destaque />
        <Indicador titulo="Receita mensal (planos)" valor={formatarMoeda(receita)} detalhe="estúdios ativos" icone="tendencia" />
        <Indicador titulo="Vencem em até 7 dias" valor={String(vencendo)} detalhe="licenças" icone="agenda" />
      </View>
      <Cartao>
        <Txt variante="subtitulo">Estúdios e licenças</Txt>
        {estudios.length === 0 ? <Txt>Nenhum estúdio cadastrado ainda.</Txt> : null}
        {estudios.map((e) => {
          const dias = diasParaVencer(e.dataVencimento, hoje);
          const tom: Tom = !e.ativo || (dias !== null && dias < 0) ? "danger" : dias !== null && dias <= 7 ? "warning" : "success";
          return (
            // No celular a linha vira um bloco: nome em cima e os selos embaixo, quebrando linha.
            <View key={e.id} style={[styles.linha, compacto ? styles.linhaEmpilhada : null]}>
              <Text style={[styles.celulaForte, compacto ? null : { flex: 2 }]}>{e.nome}</Text>
              <View style={compacto ? styles.selosEmpilhados : { flex: 1 }}>
                <Selo texto={PLANOS[e.tier].nome} tom="info" />
                {compacto ? <Selo texto={`${e.limiteTatuadores} tatuador(es)`} /> : null}
                {compacto ? <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} /> : null}
              </View>
              {compacto ? null : (
                <>
                  <Text style={[styles.celula, { flex: 1 }]}>{e.limiteTatuadores} tatuador(es)</Text>
                  <View style={{ flex: 1 }}>
                    <Selo texto={!e.ativo ? "Bloqueado" : `Vence ${formatarData(e.dataVencimento)}`} tom={tom} />
                  </View>
                </>
              )}
            </View>
          );
        })}
      </Cartao>
    </>
  );
}
