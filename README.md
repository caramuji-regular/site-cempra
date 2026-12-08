# CEMPRA — Plataforma de proteção e adoção animal

Site público responsivo para divulgação de animais e painel administrativo da equipe. A solicitação pública de adoção não exige cadastro; os dados enviados ficam visíveis apenas para usuários autorizados.

## Executar o site

Sirva a pasta por um servidor local ou hospedagem HTTPS (por exemplo, Live Server). Não abra as páginas diretamente por `file://` para testar a integração com o Supabase.

## Configurar o Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor do projeto, execute [`supabase/schema.sql`](supabase/schema.sql). O script cria as tabelas, políticas RLS, gatilhos de perfil e o bucket público de fotos de animais.
3. Em `js/supabaseClient.js`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` com os valores públicos do projeto. Nunca coloque uma chave `service_role` no site.
4. Em Authentication → Settings, desative o cadastro público de usuários e configure as URLs de redirecionamento para o domínio HTTPS do site.
5. Em Authentication → Users, convide a primeira pessoa responsável. O perfil é criado inativo; no SQL Editor, promova e ative essa conta:

   ```sql
   update public.profiles
   set role = 'admin', active = true
   where email = 'email-institucional@exemplo.gov.br';
   ```

6. Acesse `admin/login.html`. A pessoa administradora pode convidar a equipe em Authentication → Users; os novos perfis entram inativos e devem ser ativados e receber permissões no painel.

Os registros de perfil começam inativos por padrão, então habilitar acidentalmente o cadastro público não concede acesso aos dados administrativos. A autorização também é aplicada no banco por RLS; esconder páginas no navegador não é a proteção.

## Painel da equipe

O painel autenticado tem indicadores de animais, adoções, doações e visitas; gestão de animais, solicitações, doações, veterinários e atendimentos; permissões da equipe; exportação CSV; e configurações públicas de contato e avisos. Os papéis disponíveis são **Administrador** e **Equipe**. Apenas administradores gerenciam usuários e configurações.

Ao cadastrar ou atualizar animais no painel, as páginas públicas de adoção consultam os mesmos registros do Supabase. Fotos são enviadas ao bucket `animal-photos`. Solicitações de adoção podem ser enviadas sem conta, mas a política do banco permite que apenas a equipe as consulte ou altere.

O indicador analítico registra visualizações de páginas sem nome, e-mail ou endereço IP na tabela de visitas criada pelo app. Ele representa acessos registrados, não uma contagem auditada de pessoas únicas.

## Estrutura

- `*.html` — área pública do CEMPRA.
- `admin/` — login e dashboard administrativo.
- `css/` — identidade visual, componentes e layout responsivo.
- `js/` — interface pública, autenticação e operações do painel.
- `supabase/schema.sql` — esquema, permissões e políticas de acesso.
- `assets/` — identidade visual e imagens.

Enquanto o projeto Supabase não for criado e configurado, o site público continua em modo de demonstração e o painel exibe a orientação de configuração, sem simular uma autenticação segura.
