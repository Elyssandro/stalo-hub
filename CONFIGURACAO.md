# Guia de Configuração — Stalo Hub (Supabase & Autenticação)

Este guia orienta a configuração do banco de dados PostgreSQL e autenticação via Supabase para o **Stalo Hub**.

## 1. Pré-requisitos
- Conta no [Supabase](https://supabase.com).
- Projeto criado no Supabase.

## 2. Variáveis de Ambiente
Crie um arquivo `.env` na raiz do projeto baseado no `.env.example`:
```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui
```

## 3. Configuração do Banco de Dados
1. Acesse o painel do seu projeto no Supabase.
2. Vá em **SQL Editor**.
3. Cole e execute o conteúdo do arquivo `SUPABASE_SETUP.sql` localizado na raiz do projeto.
4. Isso criará todas as tabelas (`profiles`, `user_usage`, `tool_configs`, `platform_settings`, `activity_logs`, `announcements`) e políticas RLS (Row Level Security).

## 4. Configuração de Autenticação (Auth)
1. No painel do Supabase, vá em **Authentication > Providers**.
2. Habilite o provedor **Email** (com ou sem confirmação de e-mail).
3. Habilite o provedor **Google** (opcional, configurando Client ID e Secret do Google Cloud Console).
4. Configure as URLs de redirecionamento para o seu domínio de publicação.

## 5. Criação do Administrador Inicial
Após cadastrar seu primeiro usuário na aplicação, você pode promovê-lo a Administrador executando o seguinte comando no SQL Editor do Supabase:
```sql
update public.profiles set tier = 'admin' where email = 'seu-email@admin.com';
```
