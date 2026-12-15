# Plano de Testes — Stalo Hub (Autenticação, Limites e Painel Admin)

## 1. Testes de Visitantes (Sem Login)
- **Acesso Inicial:** Verificar que todas as ferramentas estão acessíveis sem login.
- **Limites Diários:** Realizar operações até atingir o limite de 5 operações diárias. Verificar exibição do modal convidando para cadastro gratuito.
- **Tamanho de Arquivo:** Tentar carregar arquivo acima de 25 MB ou mais de 3 arquivos em uma única operação. Verificar aviso de limite.

## 2. Testes de Usuários Cadastrados
- **Cadastro e Login:** Cadastrar novo usuário com nome, e-mail e senha. Fazer login e logout.
- **Limites de Usuário:** Verificar aumento do limite para 30 operações diárias, até 20 arquivos por operação e até 100 MB por arquivo.
- **Perfil e Favoritos:** Atualizar foto/perfil, favoritar ferramentas e consultar histórico.

## 3. Testes do Painel Administrativo (`/admin`)
- **Proteção de Rota:** Acessar `/admin` com usuário comum (deve ser bloqueado) e com usuário administrador (acesso liberado).
- **Gerenciamento de Usuários:** Pesquisar usuários, bloquear/desbloquear, conceder acesso ilimitado e alterar limites.
- **Gerenciamento de Ferramentas:** Ativar/desativar ferramentas, colocar em manutenção ou exigir login.
- **Configurações Gerais:** Ajustar limites globais e verificar aplicação imediata.

## 4. Funcionamento Offline / Graceful Fallback
- Verificar que, caso o Supabase não esteja conectado, a aplicação opera perfeitamente com armazenamento local (`localStorage`) e modo simulado.
