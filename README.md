# Memento - Preserve Memórias Familiares

## 📱 Sobre
Aplicação web para preservar histórias familiares através de gravações de áudio e vídeo.

## 🚀 Configuração

### 1. Supabase
1. Crie conta em [supabase.com](https://supabase.com)
2. Crie novo projeto
3. Copie URL e chave anon (Settings > API)
4. Cole em `js/config.js`

### 2. Banco de Dados
Execute o SQL fornecido no Supabase SQL Editor

### 3. Storage
Certifique-se de que os buckets `audios` e `videos` existem e são públicos

### 4. Políticas dos Buckets
```sql
-- Para bucket 'audios'
CREATE POLICY "Upload audios" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'audios');

CREATE POLICY "View audios" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'audios');

-- Mesmo para 'videos'

## 📁 Estrutura
memento/
├── index.html # Página inicial
├── dashboard.html # Dashboard do usuário
├── gravar.html # Página de gravação
├── biblioteca.html # Biblioteca de histórias
├── css/
│ └── style.css # Estilos customizados
├── js/
│ ├── config.js # Configuração Supabase
│ ├── auth.js # Autenticação
│ ├── app.js # Funções principais
│ ├── gravar.js # Gravação
│ ├── dashboard.js # Dashboard
│ └── biblioteca.js # Biblioteca
└── README.md # Este arquivo


## 🛠️ Tecnologias
- HTML5/CSS3/JavaScript
- Bootstrap 5
- Supabase (Auth + Database + Storage)
- WebRTC (gravação)

## 🚀 Deploy
1. Configure variáveis em `config.js`
2. Use HTTPS (necessário para WebRTC)
3. Deploy em Vercel/Netlify/etc

## 📝 Licença
MIT