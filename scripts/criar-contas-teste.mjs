// Gera as contas de teste do estúdio de demonstração (dados fictícios).
//
// Uso:  node scripts/criar-contas-teste.mjs <arquivo-sql-de-saida>
//
// * As senhas são aleatórias e vão SÓ para supabase/.contas-teste.local.md (ignorado pelo Git).
// * O SQL gerado leva apenas o hash bcrypt; rode-o no SQL Editor do Supabase (ou pelo conector).
// * Não use em produção: contas reais são criadas pela Edge Function de convite (próxima etapa).
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";

const saida = process.argv[2];
if (!saida) {
  console.error("Informe o caminho do arquivo SQL de saída.");
  process.exit(1);
}

const senha = () => randomBytes(18).toString("base64url"); // 24 caracteres
const contas = [
  { email: "superadmin@demo.tatunix.example", nome: "Suporte Tatunix", perfil: "SUPER_ADMIN" },
  { email: "admin@demo.tatunix.example", nome: "Dono Black Gold", perfil: "ADMIN" },
  { email: "tatuador@demo.tatunix.example", nome: "Tatuador Demo", perfil: "TATUADOR" },
].map((c) => ({ ...c, id: randomUUID(), senha: senha() }));

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const estudioId = randomUUID();
const tatuadorId = randomUUID();
const cliente1 = randomUUID();
const cliente2 = randomUUID();

let sql = `-- Gerado por scripts/criar-contas-teste.mjs — dados fictícios, só hashes de senha.
do $$
begin
  if exists (select 1 from auth.users where email like '%@demo.tatunix.example') then
    raise exception 'Contas de demonstração já existem.';
  end if;
end $$;

insert into public.estudio (id, nome, email, telefone, periodicidade, tier, data_inicio, data_vencimento, limite_tatuadores,
                            meta_faturamento, meta_sessoes)
values (${q(estudioId)}, 'Black Gold Tattoo (demo)', 'contato@demo.tatunix.example', '(11) 90000-0000', 'MENSAL', 'PRO',
        private.hoje(), private.hoje() + 30, 3, 15000, 40);
`;

for (const c of contas) {
  const hash = bcrypt.hashSync(c.senha, 10);
  sql += `
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
                        raw_user_meta_data, created_at, updated_at, confirmation_token, email_change,
                        email_change_token_new, recovery_token)
values ('00000000-0000-0000-0000-000000000000', ${q(c.id)}, 'authenticated', 'authenticated', ${q(c.email)}, ${q(hash)},
        now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (gen_random_uuid(), ${q(c.id)}, ${q(c.id)},
        json_build_object('sub', ${q(c.id)}, 'email', ${q(c.email)}, 'email_verified', true)::jsonb, 'email', now(), now(), now());
insert into public.perfil_usuario (id, estudio_id, nome, perfil)
values (${q(c.id)}, ${c.perfil === "SUPER_ADMIN" ? "null" : q(estudioId)}, ${q(c.nome)}, ${q(c.perfil)});
`;
}

const tatuador = contas.find((c) => c.perfil === "TATUADOR");
const sp = (hora) => `((private.hoje() + time '${hora}') at time zone 'America/Sao_Paulo')`;
sql += `
insert into public.tatuador (id, estudio_id, usuario_id, nome, especialidade, percentual_comissao, cor_agenda)
values (${q(tatuadorId)}, ${q(estudioId)}, ${q(tatuador.id)}, 'Tatuador Demo', 'Blackwork', 40, '#D4A548');

insert into public.cliente (id, estudio_id, nome, telefone, cidade, estado)
values (${q(cliente1)}, ${q(estudioId)}, 'Cliente Fictício Um', '(11) 90000-0001', 'São Paulo', 'SP'),
       (${q(cliente2)}, ${q(estudioId)}, 'Cliente Fictício Dois', '(11) 90000-0002', 'Mogi das Cruzes', 'SP');

insert into public.agendamento (estudio_id, tatuador_id, cliente_id, inicio, fim, status, valor, descricao)
values (${q(estudioId)}, ${q(tatuadorId)}, ${q(cliente1)}, ${sp("10:00")}, ${sp("12:00")}, 'CONCLUIDO', 800, 'Fechamento de braço'),
       (${q(estudioId)}, ${q(tatuadorId)}, ${q(cliente2)}, ${sp("15:00")}, ${sp("17:30")}, 'AGENDADO', 650, 'Rosa fineline');

insert into public.orcamento (estudio_id, tatuador_id, cliente_nome, descricao, local_corpo, valor_proposto, prazo_estimado)
values (${q(estudioId)}, ${q(tatuadorId)}, 'Cliente Fictício Dois', 'Leão realista', 'Antebraço', 1200, '2 sessões');
`;

writeFileSync(saida, sql);
writeFileSync(
  new URL("../supabase/.contas-teste.local.md", import.meta.url),
  `# Contas de teste (LOCAL — não versionar, não compartilhar)

Estúdio de demonstração: Black Gold Tattoo (demo). Dados fictícios.
ADMIN e SUPER_ADMIN pedem o cadastro de um autenticador (TOTP) no primeiro login.

| Perfil | E-mail | Senha |
|---|---|---|
${contas.map((c) => `| ${c.perfil} | ${c.email} | ${c.senha} |`).join("\n")}
`,
);
console.log("SQL gerado e senhas gravadas em supabase/.contas-teste.local.md");
