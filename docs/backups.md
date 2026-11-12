# Backups e restauração

## O que é guardado

- **Banco:** o workflow [`.github/workflows/backup.yml`](../.github/workflows/backup.yml) roda todo dia às 03:00 (Brasília) e pode ser disparado à mão (Actions → "Backup diário do banco" → Run workflow).
  - Faz `pg_dump` dos esquemas `public`, `private`, `auth` e `storage`, no formato custom.
  - Cifra o arquivo com GPG (AES-256) e guarda como artefato do GitHub por 7 dias.
  - O arquivo sem cifra é apagado na própria máquina do GitHub.
- **Chave de CPF/RG:** fica no Supabase Vault, que **não** sai no dump. Sem ela, os CPFs e RGs do backup não podem ser lidos. Guarde uma cópia da chave no cofre de senhas, longe do backup, e atualize a cópia a cada rotação. Para ler a chave, como dono do projeto, no SQL Editor:
  ```sql
  select decrypted_secret from vault.decrypted_secrets where name = 'tatunix_chave_pii';
  ```
- **Arquivos (anexos e fotos):** ficam no Supabase Storage e não entram no dump. Veja "Pendências".

## Configuração (uma vez)

1. Supabase → Project Settings → Database → **Connection string → Session pooler**. Copie a URL e troque `[YOUR-PASSWORD]` pela senha do banco.
2. GitHub → repositório → Settings → Secrets and variables → Actions → crie:
   - `SUPABASE_DB_URL` com a URL do passo 1;
   - `BACKUP_PASSPHRASE` com uma frase longa e aleatória, guardada no cofre de senhas.
3. Rode o workflow uma vez à mão e confira se o artefato aparece.

Nunca coloque essas informações em arquivos do repositório nem no chat.

## Restaurar (teste mensal obrigatório)

Use um projeto Supabase **separado**, de teste, e nunca o de produção.

```bash
gpg --decrypt --output tatunix.dump tatunix-AAAAMMDD-HHMM.dump.gpg
```

```bash
pg_restore --clean --if-exists --no-owner --no-privileges --dbname "$URL_DO_PROJETO_DE_TESTE" tatunix.dump
```

Depois:

1. Recrie o segredo da chave de PII no Vault do projeto de teste, com o **mesmo valor** guardado no cofre:
   ```sql
   select vault.create_secret('<valor do cofre>', 'tatunix_chave_pii');
   ```
2. Rode os testes de `supabase/tests/*.sql`. Todos devem dar `ok = total`.
3. Anote no `docs/backups.md` a data e o resultado do teste de restauração.

## Plano pago

No plano Pro do Supabase há backup diário gerenciado e, com o add-on, PITR (restauração para qualquer instante). Com ele, este workflow passa a ser uma segunda cópia, fora do provedor.

## Pendências

- Cópia dos arquivos do Storage: script com a `service_role` (rodado fora do app) que baixa os buckets `anexos` e `fotos` e cifra o pacote.
- Registro dos testes de restauração (data e resultado).
