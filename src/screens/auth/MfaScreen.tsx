import { useEffect, useState } from "react";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { Aviso, Botao, Campo, Carregando, Cartao, Tela, Txt } from "../../components/ui";
import * as auth from "../../services/authService";
import type { CadastroTotp } from "../../services/authService";
import { useApp } from "../../store/AppStore";
import { spacing } from "../../theme";
import { mensagemAmigavel } from "../../utils/errors";
import { codigoTotpValido } from "../../utils/validation";

/**
 * Segundo fator obrigatório para ADMIN e SUPER_ADMIN.
 * Primeira vez: cadastra o autenticador (QR code). Depois: só pede o código.
 * Sem isto o banco não entrega nenhum dado (RLS exige sessão aal2).
 */
export default function MfaScreen() {
  const { acesso, recarregar, sair } = useApp();
  const [fatorId, setFatorId] = useState<string | null>(null);
  const [cadastro, setCadastro] = useState<CadastroTotp | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    auth
      .fatorTotpVerificado()
      .then(async (existente) => {
        if (existente) return { fator: existente, novo: null };
        const novo = await auth.iniciarCadastroTotp();
        return { fator: novo.fatorId, novo };
      })
      .then(
        ({ fator, novo }) => {
          if (!ativo) return;
          setFatorId(fator);
          setCadastro(novo);
          setPreparando(false);
        },
        (e) => {
          if (!ativo) return;
          setErro(mensagemAmigavel(e));
          setPreparando(false);
        },
      );
    return () => {
      ativo = false;
    };
  }, []);

  async function confirmar() {
    if (!fatorId || !codigoTotpValido(codigo)) {
      setErro("Digite os 6 números do aplicativo autenticador.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await auth.verificarTotp(fatorId, codigo);
      await recarregar();
    } catch (e) {
      setErro(mensagemAmigavel(e));
      setEnviando(false);
    }
  }

  if (preparando) return <Carregando />;

  return (
    <Tela centralizar>
      <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <Txt variante="titulo">Verificação em duas etapas</Txt>
          <Txt>
            {acesso?.nome ? `${acesso.nome}, a` : "A"}s contas de administração exigem um código do aplicativo
            autenticador (Google Authenticator, Microsoft Authenticator ou similar).
          </Txt>
        </View>
        <Cartao style={{ gap: spacing.md }}>
          {cadastro ? (
            <>
              <Txt variante="subtitulo">1. Cadastre o Tatunix Pro no autenticador</Txt>
              <View style={{ alignSelf: "center", backgroundColor: "#ffffff", padding: spacing.sm, borderRadius: 8 }}>
                <SvgXml xml={cadastro.qrSvg} width={180} height={180} />
              </View>
              <Txt variante="legenda">Sem câmera? Digite esta chave no aplicativo:</Txt>
              <Txt variante="rotulo" style={{ letterSpacing: 1 }}>
                {cadastro.segredo}
              </Txt>
              <Txt variante="subtitulo">2. Digite o código gerado</Txt>
            </>
          ) : null}
          <Campo
            rotulo="Código de 6 dígitos"
            value={codigo}
            onChangeText={(t) => setCodigo(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            onSubmitEditing={() => void confirmar()}
          />
          {erro ? <Aviso texto={erro} /> : null}
          <Botao titulo="Confirmar" onPress={() => void confirmar()} carregando={enviando} desabilitado={!fatorId} />
          <Botao titulo="Sair" variante="secundario" onPress={() => void sair()} />
        </Cartao>
      </View>
    </Tela>
  );
}
