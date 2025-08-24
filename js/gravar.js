// gravar.js - Funcionalidades de gravação

let mediaRecorder = null;
let recordedChunks = [];
let stream = null;
let timerInterval = null;
let segundos = 0;
let gravacaoBlob = null;

// Iniciar gravação
async function iniciarGravacao() {
    try {
        // Reset
        recordedChunks = [];
        gravacaoBlob = null;
        segundos = 0;
        
        const tipo = document.querySelector('input[name="tipoGravacao"]:checked').value;
        const constraints = tipo === 'video' 
            ? { video: true, audio: true }
            : { audio: true };
        
        // Solicitar permissão
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Configurar preview
        if (tipo === 'video') {
            const video = document.getElementById('videoPreview');
            video.srcObject = stream;
            video.style.display = 'block';
            video.play();
            document.getElementById('audioVisualizer').style.display = 'none';
        } else {
            document.getElementById('videoPreview').style.display = 'none';
            document.getElementById('audioVisualizer').style.display = 'block';
            configurarVisualizadorAudio(stream);
        }
        
        // Criar MediaRecorder
        const options = {
            mimeType: tipo === 'video' ? 'video/webm' : 'audio/webm'
        };
        
        mediaRecorder = new MediaRecorder(stream, options);
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                recordedChunks.push(event.data);
            }
        };
        
        mediaRecorder.onstop = () => {
            const tipo = document.querySelector('input[name="tipoGravacao"]:checked').value;
            gravacaoBlob = new Blob(recordedChunks, { 
                type: tipo === 'video' ? 'video/webm' : 'audio/webm' 
            });
            
            mostrarPreview();
            document.getElementById('btnSalvar').disabled = false;
        };
        
        // Iniciar gravação
        mediaRecorder.start();
        
        // Atualizar UI
        document.getElementById('btnIniciar').style.display = 'none';
        document.getElementById('btnParar').style.display = 'inline-block';
        document.getElementById('timer').style.display = 'block';
        document.getElementById('status').textContent = 'Gravando...';
        document.getElementById('status').className = 'text-danger mt-3';
        
        iniciarTimer();
        
    } catch (error) {
        console.error('Erro ao iniciar gravação:', error);
        alert('Erro ao acessar câmera/microfone. Verifique as permissões.');
    }
}

// Parar gravação
function pararGravacao() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    }
    
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
    
    if (timerInterval) {
        clearInterval(timerInterval);
    }
    
    // Atualizar UI
    document.getElementById('btnIniciar').style.display = 'inline-block';
    document.getElementById('btnParar').style.display = 'none';
    document.getElementById('status').textContent = 'Gravação finalizada';
    document.getElementById('status').className = 'text-success mt-3';
}

// Mostrar preview
function mostrarPreview() {
    const tipo = document.querySelector('input[name="tipoGravacao"]:checked').value;
    const url = URL.createObjectURL(gravacaoBlob);
    
    if (tipo === 'video') {
        const video = document.getElementById('videoPreview');
        video.srcObject = null;
        video.src = url;
        video.controls = true;
    } else {
        const container = document.getElementById('audioVisualizer');
        const audio = document.createElement('audio');
        audio.src = url;
        audio.controls = true;
        audio.className = 'w-100 mt-3';
        
        // Remover player anterior
        const oldAudio = container.querySelector('audio');
        if (oldAudio) oldAudio.remove();
        
        container.appendChild(audio);
    }
}

// Timer
function iniciarTimer() {
    timerInterval = setInterval(() => {
        segundos++;
        const mins = Math.floor(segundos / 60);
        const secs = segundos % 60;
        document.getElementById('timer').textContent = 
            `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }, 1000);
}

// Visualizador de áudio
function configurarVisualizadorAudio(stream) {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    
    source.connect(analyser);
    analyser.fftSize = 256;
    
    const canvas = document.getElementById('waveform');
    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    function draw() {
        requestAnimationFrame(draw);
        
        analyser.getByteFrequencyData(dataArray);
        
        ctx.fillStyle = 'rgb(240, 240, 240)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const barWidth = (canvas.width / bufferLength) * 2.5;
        let barHeight;
        let x = 0;
        
        for (let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] / 2;
            
            ctx.fillStyle = `rgb(108, 99, 255)`;
            ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
            
            x += barWidth + 1;
        }
    }
    
    draw();
}

// Função para upload de arquivo
async function uploadArquivo(arquivo, bucket) {
    try {
        // Gerar nome único para o arquivo
        const timestamp = Date.now();
        const nomeArquivo = `${timestamp}_${arquivo.name}`;
        
        // Upload para o Supabase Storage
        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(nomeArquivo, arquivo);
        
        if (error) {
            console.error('Erro no upload:', error);
            throw error;
        }
        
        // Obter URL público
        const { data: { publicUrl } } = supabase.storage
            .from(bucket)
            .getPublicUrl(nomeArquivo);
        
        return publicUrl;
        
    } catch (error) {
        console.error('Erro ao fazer upload:', error);
        throw new Error('Falha no upload do arquivo');
    }
}

// Função para salvar história no banco
async function salvarHistoria(historia) {
    try {
        // Obter usuário atual
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Usuário não autenticado');
        
        // Obter family_id do usuário
        const { data: memberData, error: memberError } = await supabase
            .from('family_members')
            .select('family_id')
            .eq('user_id', user.id)
            .eq('status', 'accepted')
            .single();
        
        if (memberError || !memberData) {
            console.error('Erro ao buscar família:', memberError);
            throw new Error('Usuário não está associado a uma família');
        }
        
        // Preparar dados para inserir
        const storyData = {
            title: historia.titulo,
            description: `Entrevistado: ${historia.entrevistado} | Entrevistador: ${historia.entrevistador}`,
            media_url: historia.url,
            type: historia.tipo,
            duration: historia.duracao,
            tags: historia.tags,
            user_id: user.id,
            family_id: memberData.family_id
        };
        
        // Inserir no banco
        const { data, error } = await supabase
            .from('stories')
            .insert(storyData)
            .select();
        
        if (error) {
            console.error('Erro ao salvar história:', error);
            throw error;
        }
        
        return data;
        
    } catch (error) {
        console.error('Erro ao salvar história:', error);
        throw error;
    }
}

// Salvar gravação
async function salvarGravacao() {
    const titulo = document.getElementById('tituloHistoria').value.trim();
    const entrevistado = document.getElementById('entrevistado').value.trim();
    const entrevistador = document.getElementById('entrevistador').value.trim();
    const tags = document.getElementById('tags').value
        .split(',')
        .map(t => t.trim())
        .filter(t => t);
    const tipo = document.querySelector('input[name="tipoGravacao"]:checked').value;
    
    // Validações
    if (!titulo || !entrevistado || !entrevistador) {
        alert('Preencha todos os campos obrigatórios');
        return;
    }
    
    if (!gravacaoBlob) {
        alert('Nenhuma gravação encontrada');
        return;
    }
    
    const btnSalvar = document.getElementById('btnSalvar');
    const textoOriginal = btnSalvar.innerHTML;
    
    try {
        // Loading
        btnSalvar.disabled = true;
        btnSalvar.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Enviando...';
        
        // Criar arquivo
        const arquivo = new File([gravacaoBlob], `gravacao.webm`, {
            type: gravacaoBlob.type
        });
        
        // Upload para o bucket correto
        const bucket = tipo === 'video' ? 'videos' : 'audios';
        const url = await uploadArquivo(arquivo, bucket);
        
        // Salvar no banco
        const historia = {
            titulo,
            entrevistado,
            entrevistador,
            tags,
            tipo,
            duracao: segundos,
            url
        };
        
        await salvarHistoria(historia);
        
        alert('História salva com sucesso!');
        window.location.href = 'biblioteca.html';
        
    } catch (error) {
        console.error('Erro ao salvar:', error);
        alert('Erro ao salvar: ' + error.message);
        
        btnSalvar.disabled = false;
        btnSalvar.innerHTML = textoOriginal;
    }
}

// Adicionar pergunta
function adicionarPergunta() {
    const pergunta = prompt('Digite a pergunta:');
    
    if (pergunta) {
        const container = document.getElementById('perguntas');
        const div = document.createElement('div');
        div.className = 'form-check mb-2';
        div.innerHTML = `
            <input class="form-check-input" type="checkbox" id="pergunta_${Date.now()}">
            <label class="form-check-label">
                ${pergunta}
            </label>
        `;
        container.appendChild(div);
    }
}

// Carregar modelo
function carregarModelo() {
    const modelos = {
        vida: [
            "Onde você nasceu e como era o lugar?",
            "Quais suas primeiras memórias de infância?",
            "Como era sua família quando criança?",
            "Qual momento mais importante da sua vida?",
            "Que conselho daria para futuras gerações?"
        ],
        infancia: [
            "Qual sua memória mais antiga?",
            "Como era a casa onde morava?",
            "Quais eram suas brincadeiras?",
            "Como era a escola?",
            "Quem eram seus amigos?"
        ],
        tradicoes: [
            "Quais tradições da família?",
            "Como celebravam as festas?",
            "Que receitas foram passadas?",
            "Histórias sempre contadas?",
            "Valores da família?"
        ]
    };
    
    const escolha = prompt('Escolha:\n1-Vida\n2-Infância\n3-Tradições');
    let perguntas = [];
    
    if (escolha === '1') perguntas = modelos.vida;
    else if (escolha === '2') perguntas = modelos.infancia;
    else if (escolha === '3') perguntas = modelos.tradicoes;
    else return;
    
    const container = document.getElementById('perguntas');
    container.innerHTML = '';
    
    perguntas.forEach((p, i) => {
        container.innerHTML += `
            <div class="form-check mb-2">
                <input class="form-check-input" type="checkbox" id="p${i}">
                <label class="form-check-label" for="p${i}">${p}</label>
            </div>
        `;
    });
}
document.addEventListener('DOMContentLoaded', () => {
    const perguntas = JSON.parse(localStorage.getItem('perguntasModelo') || '[]');
    if (perguntas.length > 0) {
        const campo = document.getElementById('campoPerguntas');
        if (campo) {
            campo.value = perguntas.join('\n');
        }
        localStorage.removeItem('perguntasModelo');
    }
});