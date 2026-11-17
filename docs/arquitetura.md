# Arquitetura

## Visão geral

```
App Expo (React Native + TypeScript) — o mesmo código roda na web e no Android
   │  supabase-js: HTTPS com o token do usuário; só URL + chave publishable/anon no app
   ▼
Supabase (projeto "tatunix-pro", região São Paulo)
   ├─ Auth .............. login, senha (mín. 10), MFA TOTP, cadastro aberto desligado
   ├─ Postgres + RLS .... tabelas, regras e permissões (todas as regras de acesso ficam aqui)
   ├─ RPCs (funções) .... fluxos de negócio: orçamento, financeiro, relatórios, documentos…
   ├─ Edge Function ..... "contas": criar contas e resetar senha/MFA (única que usa a service_role)
   ├─ Storage ........... buckets privados "anexos" e "fotos" (URLs assinadas temporárias)
   ├─ Realtime .......... notificações em tempo real
   ├─ Vault ............. chave que cifra CPF/RG
   └─ pg_cron ........... alertas de segurança a cada 15 min
```

Não há servidor próprio, ao contrário da versão Java (Spring Boot). O app fala direto com o Supabase, e quem decide o que cada usuário pode ver e fazer é o **banco**: RLS em todas as tabelas, mais funções que conferem perfil, estúdio e dono.

## Perfis

| Perfil | Quem é | O que faz |
|---|---|---|
| `SUPER_ADMIN` | dono da plataforma | cria estúdios e o admin de cada um, define plano e licença, bloqueia, reseta senha e MFA de admin, vê o log e os alertas |
| `ADMIN` | dono do estúdio | vê o estúdio inteiro: agenda, clientes, profissionais, orçamentos, financeiro, caixa, relatórios, estoque, marketing e avaliações |
| `TATUADOR` | profissional do estúdio | vê a própria agenda e os próprios ganhos, envia orçamentos, atende clientes |

A verificação em duas etapas é opcional para todos os perfis (ativada em Configurações). Quem tem um autenticador confirmado só recebe dados com sessão `aal2`, ou seja, depois do código; quem não ativou entra só com a senha (`private.mfa_exigido()`).

## Como o acesso é decidido

1. **Quem é o usuário:** `perfil_usuario` liga a conta do Auth a um perfil e a um estúdio. O app só lê; quem cria é a Edge Function `contas`.
2. **Conta liberada agora?** `private.acesso_liberado()` confere usuário ativo, estúdio ativo, licença em dia e MFA quando exigido. Todas as policies começam por ela, então desativar alguém corta o acesso na hora.
3. **Por estúdio:** toda tabela de negócio tem `estudio_id`. Um trigger preenche esse campo com o estúdio do usuário, e o app não consegue escolher.
4. **Por perfil e dono:** as policies separam ADMIN e TATUADOR; o tatuador só mexe na própria agenda e nos próprios orçamentos.
5. **Registro de outro estúdio "não existe":** o RLS esconde a linha, como o 404 da versão Java.

Mudanças de status com regra (orçamento, licença) só acontecem por RPC. A tabela não aceita escrita direta nesses campos.

## Código do app

Organizado **por funcionalidade**, com as camadas da Clean Architecture dentro de cada uma (decisão de 17/11/2026, que substitui as pastas por tipo `screens/`, `services/`, `domain/`…):

| Pasta | Conteúdo |
|---|---|
| `src/app` | composição: `TatunixApp` (etapa login → MFA → painel), `AreaLogada`, rotas do menu (`navegacao.ts`) e a moldura (barra superior e barra inferior) |
| `src/features/<funcionalidade>/domain` | regras puras em `.ts` (sem React, Expo nem Supabase), cobertas por `pnpm test` |
| `src/features/<funcionalidade>/services` | acesso ao Supabase em `.ts`; telas e componentes nunca chamam o Supabase direto |
| `src/features/<funcionalidade>/screens` | uma tela por arquivo (`.tsx`) |
| `src/features/<funcionalidade>/components` | formulários, fichas e blocos da funcionalidade (`.tsx`) |
| `src/shared/ui` | botão, campo, cartão, indicador, ícones… (sem regra de negócio) |
| `src/shared/theme` | cores, fontes e medidas (as mesmas da versão web) e os pontos de quebra |
| `src/shared/hooks` | `useLarguraTela` (layout responsivo) e `useMensagens` |
| `src/shared/lib` | cliente Supabase e armazenamento seguro da sessão |
| `src/shared/domain` | tipos comuns (`models.ts`) e datas no fuso de São Paulo (`datas.ts`) |

Funcionalidades: `acesso` (login, MFA, sessão `useApp`, CAPTCHA), `agenda`, `clientes`, `orcamentos`, `financeiro` (financeiro, caixa, relatórios), `painel`, `cadastros` (estúdios, profissionais, contas), `apoio` (estoque, marketing, avaliações, auditoria), `notificacoes`, `configuracoes` e `arquivos` (anexos e fotos).

### Direção das dependências

```mermaid
flowchart LR
  app --> features
  app --> shared
  features --> shared
  subgraph features
    painel --> financeiro & cadastros
    agenda <--> clientes
    configuracoes --> cadastros & arquivos
    todas[demais telas] --> acesso[acesso: sessão useApp] & arquivos
  end
```

- `shared` não importa `features` nem `app`; `features` não importam `app`.
- Entre funcionalidades vale importar o `domain/` (puro) e a sessão. Serviços e componentes de outra só nos casos do diagrama. `agenda` ↔ `clientes` é intencional: a agenda escolhe o cliente e a ficha do cliente mostra o histórico de sessões; separar exigiria duplicar a consulta.
- Conferência mecânica (skill clean-architecture): `rg "features/|/app/" src/shared` e `rg "supabase|react|expo" src/features/*/domain` devem voltar vazios.

### Navegação

A área logada tem uma rota por tela (`src/app/navegacao.ts`), e o menu muda por perfil:

- **Barra inferior de navegação** (`app/moldura/BarraInferior.tsx`), no padrão de app: quando todas as telas do perfil cabem (`LARGURA_ABA` = 84px por botão), todas ficam na barra; senão ficam as 4 principais (`PRINCIPAIS` em `navegacao.ts`) e o botão **Mais** abre uma folha com o resto, mantendo o grupo "Gestão". A regra é a função pura `abasDoPerfil`, testada.
- **Barra superior:** só a logo do app (`shared/ui/Logo`) e o sino de notificações. A conta e o botão **Sair da conta** ficam em Configurações.
- **Notificações:** abrem pelo sino da barra superior, com o contador atualizado em tempo real.

### Fluxo de orçamento

```
PENDENTE ──aprovar──> APROVADO
PENDENTE ──negar────> NEGADO
PENDENTE ──revisão──> CONTRAPROPOSTA ──reenviar──> PENDENTE
PENDENTE | CONTRAPROPOSTA ──cancelar──> CANCELADO
```

O tatuador envia, corrige e cancela; o ADMIN decide. Cada passo notifica o outro lado (`supabase/migrations/…_fluxos.sql`).

### Agenda sem conflito

Uma constraint de exclusão (`agendamento_sem_conflito`) impede que o mesmo tatuador tenha duas sessões AGENDADAS sobrepostas. A regra vale mesmo com duas pessoas salvando ao mesmo tempo.

## Banco de dados

- **Estrutura só por migrations** em `supabase/migrations`, aplicadas em ordem. Nunca edite uma migration já aplicada: crie outra.
- **Exclusões são lógicas** (`ativo = false`). Excluir um cliente apaga os dados pessoais dele (LGPD).
- **CPF e RG** ficam cifrados (`cpf_cifrado`, `rg_cifrado`); a busca usa `cpf_hash` (HMAC).
- **Log de auditoria:** triggers gravam quem fez o quê, só com os nomes dos campos e nunca os valores.

Detalhes das tabelas e funções: [api.md](api.md). Segurança: [../SECURITY.md](../SECURITY.md).
