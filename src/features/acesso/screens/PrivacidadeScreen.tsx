import { View } from "react-native";
import { BotaoPequeno, Cartao, Tela, Txt } from "../../../shared/ui";
import { env } from "../../../shared/config/env";
import { colors, spacing } from "../../../shared/theme";

const ATUALIZADO_EM = "12/11/2026";

/**
 * Política de privacidade (LGPD) — pública, aberta pelo link do login.
 * Adaptada da versão web para esta stack (Supabase). É um modelo: os trechos entre
 * colchetes precisam ser preenchidos antes de uso real e o texto não substitui orientação jurídica.
 */
export default function PrivacidadeScreen({ aoVoltar }: { aoVoltar: () => void }) {
  return (
    <Tela>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <BotaoPequeno titulo="← Voltar" onPress={aoVoltar} />
        <Txt variante="titulo">Política de Privacidade</Txt>
      </View>
      <Txt variante="legenda">Atualizada em {ATUALIZADO_EM}.</Txt>
      <Secao titulo="1. Quem somos">
        O Tatunix Pro é um sistema de gestão para estúdios de tatuagem. Cada estúdio cadastra e administra os dados dos
        próprios clientes e tatuadores. Nesse papel, o estúdio é o controlador dos dados dos seus clientes, e o Tatunix Pro
        atua como operador, tratando os dados apenas para prestar o serviço ao estúdio.
      </Secao>
      <Secao titulo="2. Quais dados tratamos">
        {"• Usuários do sistema (administradores e tatuadores): nome, e-mail, senha (guardada só como hash) e foto de perfil opcional.\n" +
          "• Clientes dos estúdios: nome (obrigatório) e, se o estúdio quiser informar, CPF, RG, telefone, e-mail, Instagram, data de nascimento, endereço e observações. CPF e RG ficam cifrados.\n" +
          "• Atendimento: agendamentos, valores, orçamentos, avaliações e arquivos anexados (fotos de referência, resultado e termos).\n" +
          "• Registros técnicos: horário e tipo das ações sensíveis (log de auditoria, sem os valores dos campos) e dados de acesso usados para segurança."}
      </Secao>
      <Secao titulo="3. Para que usamos">
        {"• Permitir que o estúdio organize agenda, clientes, orçamentos e financeiro.\n" +
          "• Autenticar usuários (com verificação em duas etapas para todos) e proteger o sistema contra acessos indevidos.\n" +
          "• Cumprir obrigações legais, como a guarda de registros de acesso (Marco Civil da Internet).\n" +
          "Não vendemos dados e não usamos dados para publicidade."}
      </Secao>
      <Secao titulo="4. Com quem compartilhamos">
        {"• Supabase (banco de dados, autenticação e armazenamento de arquivos), em servidores no Brasil (São Paulo).\n" +
          "• Cloudflare Turnstile, quando ativo, para confirmar no login que o acesso não é de um robô.\n" +
          "• Google Fonts: a fonte Inter é baixada com o app.\n" +
          "Os dados de um estúdio nunca ficam visíveis para outro estúdio."}
      </Secao>
      <Secao titulo="5. Por quanto tempo guardamos">
        Enquanto o estúdio usar o sistema. Quando um cliente é excluído, os dados pessoais dele (CPF, RG, contato e
        endereço) são apagados e o nome é substituído por “Cliente removido”. O histórico de sessões e valores é mantido de
        forma anônima para a contabilidade do estúdio. [Informe aqui o prazo de guarda de termos de consentimento
        assinados, se houver obrigação legal.]
      </Secao>
      <Secao titulo="6. Seus direitos">
        Pela LGPD (art. 18), você pode pedir confirmação de tratamento, acesso, correção, anonimização ou exclusão dos seus
        dados. Se você é cliente de um estúdio, faça o pedido ao próprio estúdio, que é o controlador. Para outros
        assuntos, fale com: {env.supportEmail}.
      </Secao>
      <Secao titulo="7. Segurança">
        Senhas com hash, verificação em duas etapas para todos os usuários, CPF e RG cifrados, isolamento de dados entre
        estúdios no próprio banco, arquivos em armazenamento privado, log de auditoria e alertas automáticos.
      </Secao>
      <Txt variante="legenda" cor={colors.text3}>
        Este é um projeto acadêmico e de portfólio. O texto acima é um modelo e não constitui orientação jurídica.
      </Txt>
    </Tela>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Cartao>
      <Txt variante="subtitulo">{titulo}</Txt>
      <Txt>{children}</Txt>
    </Cartao>
  );
}
