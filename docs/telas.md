# Telas do Tatunix Pro (app)

O visual é o mesmo da versão web (Java):
- preto `#09090B` com dourado `#D4A548` e a fonte Inter;
- papéis de parede de tatuagem com camada escura por cima;
- barra superior só com a logo do app e o sino de notificações; barra inferior com as telas do perfil; o botão **Sair da conta** fica em Configurações, junto com o nome, o perfil e o estúdio;
- cartões de indicador com rótulo em caixa alta e ícone.

No celular, a barra inferior mostra as 4 telas principais e o botão "Mais", que abre as demais (com o grupo "Gestão").

Cada perfil vê só o que é dele: o menu muda conforme o perfil, e o banco confere a permissão em toda consulta.

## Acesso público

| Tela | O que tem |
|---|---|
| **Login** | e-mail e senha, CAPTCHA (quando ligado) e link para a política de privacidade |
| **Política de privacidade (LGPD)** | quais dados, para quê, com quem e direitos do titular |
| **Verificação em duas etapas** | só para quem ativou: pede o código do autenticador no login. Ativar/desativar (QR code ou chave) fica em Configurações |
| **Acesso indisponível** | conta desativada, estúdio bloqueado ou licença vencida, com o motivo |

## Super admin

| Tela | O que tem |
|---|---|
| **Dashboard** | estúdios, receita mensal dos planos, licenças vencendo, lista de estúdios |
| **Estúdios** | criar estúdio + admin, renovar licença, bloquear/ativar, mudar plano e limite, resetar senha e MFA do admin |
| **Auditoria** | alertas de segurança abertos e log de todas as ações sensíveis |
| **Configurações** | foto, nome e senha |

## Dono do estúdio (ADMIN)

| Tela | O que tem |
|---|---|
| **Dashboard** ("Painel de Estúdio") | faturamento do mês, fica pro estúdio, comissões a pagar, sessões concluídas, saldo do caixa, agenda do dia e quanto pagar a cada tatuador |
| **Agenda** | dia a dia, todos os tatuadores; criar, editar, concluir, falta, cancelar, remover; fotos e arquivos da sessão |
| **Clientes** | busca por nome, telefone ou CPF; ficha com contato, endereço, WhatsApp, CPF/RG cifrados, documentos, histórico e exclusão (LGPD) |
| **Profissional** | tatuadores: comissão, cor na agenda, acesso ao sistema, redefinir senha, desligar/reativar |
| **Orçamentos** | pendentes e todos; aprovar, pedir revisão, negar; imagens de referência |
| **Financeiro** | bruto, comissões, líquido, metas do mês e comissão por tatuador |
| **Caixa** | entradas (sessões + lançamentos), saídas, saldo, novo lançamento |
| **Relatórios** | período livre: faturamento, ticket médio, status, ranking, principais clientes |
| **Estoque** | itens, ajuste rápido, alerta de reposição |
| **Marketing** | aniversariantes, clientes sem retorno, retenção, atalho de WhatsApp |
| **Avaliações** | avaliar sessões concluídas, ranking, comentários |
| **Auditoria** | log das ações sensíveis do estúdio |
| **Notificações** (sino) | orçamentos enviados e sessões concluídas |
| **Configurações** | foto, nome, senha, dados e metas do estúdio |

## Tatuador

| Tela | O que tem |
|---|---|
| **Dashboard** ("Meu Painel") | os próprios ganhos do mês, receita gerada, sessões, orçamentos em revisão, a própria agenda do dia |
| **Agenda** | só as sessões dele |
| **Clientes** | consulta e cadastro para atender e agendar |
| **Orçamentos** | enviar, corrigir após revisão, cancelar, anexar referências |
| **Avaliações** | a própria média, ranking do estúdio, comentários das próprias sessões |
| **Notificações** (sino) | decisão dos orçamentos e sessões marcadas pelo estúdio |
| **Configurações** | foto, nome e senha |

## Capturas de tela

Ainda não há capturas das telas logadas. Para gerá-las, entre com as contas de demonstração (veja [desenvolvimento.md](desenvolvimento.md)) e salve em `docs/screenshots/<perfil>/`, como na versão Java.
