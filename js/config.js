// config.js - Configuração do Supabase

// IMPORTANTE: Substitua com suas credenciais do Supabase
const SUPABASE_URL = 'https://vtdnenhrztrontohrbcu.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ0ZG5lbmhyenRyb250b2hyYmN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk4MzM0NTcsImV4cCI6MjA2NTQwOTQ1N30.DuxZUYgGbyTnHfA8gwtUoQsmab12ger16JAP_qY3mQE';

// Inicializar Supabase
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Verificar se Supabase foi carregado corretamente
if (typeof supabase === 'undefined') {
    console.error('Erro: Supabase não foi carregado corretamente');
} else {
    console.log('Supabase carregado com sucesso');
}