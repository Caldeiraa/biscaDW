const NAIPES = ['Ouros', 'Copas', 'Espadas', 'Paus'];

const SIMBOLOS_NAIPES = {
    'Copas': '♥',
    'Ouros': '♦',
    'Espadas': '♠',
    'Paus': '♣'
};

const NAIPES_CONTRARIOS = {
    'Ouros': 'Copas',
    'Copas': 'Ouros',
    'Espadas': 'Paus',
    'Paus': 'Espadas'
};

const CARTAS_BASE = [
    { valor: 'Ás', pontos: 11, forca: 10 },
    { valor: '7', pontos: 10, forca: 9 },
    { valor: 'Rei', pontos: 4, forca: 8 },
    { valor: 'Valete', pontos: 3, forca: 7 },
    { valor: 'Dama', pontos: 2, forca: 6 },
    { valor: '6', pontos: 0, forca: 5 },
    { valor: '5', pontos: 0, forca: 4 },
    { valor: '4', pontos: 0, forca: 3 },
    { valor: '3', pontos: 0, forca: 2 },
    { valor: '2', pontos: 0, forca: 1 }
];

const estado = {
    placarPartida: { dupla1: 0, dupla2: 0 },
    partidaEncerrada: false,
    maoAtiva: false,
    monte: [],
    cartaTrunfoMesa: null,
    naipeTrunfo: null,
    multiplicador: 1,
    seteDeTrunfoJogado: false,
    jogadores: [
        { id: 0, nome: 'Você', dupla: 1, mao: [] },
        { id: 1, nome: 'Adversário 1', dupla: 2, mao: [] },
        { id: 2, nome: 'Parceiro', dupla: 1, mao: [] },
        { id: 3, nome: 'Adversário 2', dupla: 2, mao: [] }
    ],
    pontosMao: { dupla1: 0, dupla2: 0 },
    jogadorVez: 0,
    cartasNaMesa: [],
    primeiraJogadaFeita: false,
    processandoRodada: false
};

let intervaloTimer = null;
let tempoRestante = 30;
let bloqueioJogada = false;
let timeoutAviso = null;

function el(id) {
    return document.getElementById(id);
}

function criarBaralho() {
    const baralho = [];
    for (const naipe of NAIPES) {
        for (const item of CARTAS_BASE) {
            baralho.push({
                id: `${item.valor}_${naipe}`,
                valor: item.valor,
                naipe: naipe,
                pontos: item.pontos,
                forca: item.forca
            });
        }
    }
    return baralho;
}

function embaralhar(baralho) {
    const lista = [...baralho];
    for (let i = lista.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
}

function definirNaipeCorte(carta) {
    if (carta.valor === 'Ás' || carta.valor === '7') {
        return NAIPES_CONTRARIOS[carta.naipe];
    }
    return carta.naipe;
}

function cortarBaralho() {
    if (estado.maoAtiva) return;

    const baralho = embaralhar(criarBaralho());
    const idx = Math.floor(Math.random() * baralho.length);
    const cartaTrunfo = baralho.splice(idx, 1)[0];
    baralho.unshift(cartaTrunfo);

    const naipeDefinido = definirNaipeCorte(cartaTrunfo);

    estado.cartaTrunfoMesa = cartaTrunfo;
    estado.naipeTrunfo = naipeDefinido;
    estado.multiplicador = 1;
    estado.monte = baralho;

    distribuirCartas();

    if (cartaTrunfo.valor === 'Ás' || cartaTrunfo.valor === '7') {
        mostrarAviso(`Corte: saiu ${cartaTrunfo.valor} de ${cartaTrunfo.naipe}. Trunfo virou ${naipeDefinido}!`);
    } else {
        mostrarAviso(`Corte realizado. Trunfo: ${cartaTrunfo.naipe} (x1).`);
    }
}

function baterJogo() {
    if (estado.maoAtiva) return;

    const baralho = embaralhar(criarBaralho());
    const idxCopas = baralho.findIndex(c => c.naipe === 'Copas');
    const cartaTrunfo = baralho.splice(idxCopas, 1)[0];
    baralho.unshift(cartaTrunfo);

    estado.cartaTrunfoMesa = cartaTrunfo;
    estado.naipeTrunfo = 'Copas';
    estado.multiplicador = 2;
    estado.monte = baralho;

    distribuirCartas();
    mostrarAviso('Copas batida! Trunfo: Copas (pontos em dobro x2).');
}

function distribuirCartas() {
    estado.maoAtiva = true;
    estado.primeiraJogadaFeita = false;
    estado.cartasNaMesa = [];
    estado.pontosMao = { dupla1: 0, dupla2: 0 };
    estado.seteDeTrunfoJogado = false;

    for (const jogador of estado.jogadores) {
        jogador.mao = [];
    }

    for (let r = 0; r < 3; r++) {
        for (let j = 0; j < 4; j++) {
            estado.jogadores[j].mao.push(estado.monte.pop());
        }
    }

    el('painelInicio').style.display = 'none';

    atualizarTrunfoTela();
    atualizarMonteTela();
    renderizarMinhaMao();
    renderizarOponentes();
    atualizarPlacarTela();

    verificarTrocaDoDois();
    atualizarTurno(estado.jogadorVez);

    if (estado.jogadorVez !== 0) {
        agendarJogadaBot();
    }
}

function verificarTrocaDoDois() {
    if (estado.primeiraJogadaFeita) {
        el('areaTrocaDois').style.display = 'none';
        return;
    }

    const maoUsuario = estado.jogadores[0].mao;
    const temDois = maoUsuario.some(c => c.valor === '2' && c.naipe === estado.naipeTrunfo);

    if (temDois && estado.cartaTrunfoMesa && estado.cartaTrunfoMesa.valor !== '2') {
        el('areaTrocaDois').style.display = 'block';
    } else {
        el('areaTrocaDois').style.display = 'none';
    }

    for (let i = 1; i < 4; i++) {
        const bot = estado.jogadores[i];
        const idxDois = bot.mao.findIndex(c => c.valor === '2' && c.naipe === estado.naipeTrunfo);
        if (idxDois !== -1 && estado.cartaTrunfoMesa && estado.cartaTrunfoMesa.forca > 1) {
            const cartaDois = bot.mao[idxDois];
            bot.mao[idxDois] = estado.cartaTrunfoMesa;
            estado.cartaTrunfoMesa = cartaDois;
            if (estado.monte.length > 0) {
                estado.monte[0] = cartaDois;
            }
            atualizarTrunfoTela();
            mostrarAviso(`${bot.nome} trocou o 2 de trunfo pela carta da mesa.`);
            break;
        }
    }
}

function trocarDoisUsuario() {
    if (estado.primeiraJogadaFeita) return;
    const mao = estado.jogadores[0].mao;
    const idx = mao.findIndex(c => c.valor === '2' && c.naipe === estado.naipeTrunfo);

    if (idx !== -1 && estado.cartaTrunfoMesa) {
        const cartaDois = mao[idx];
        const cartaMesa = estado.cartaTrunfoMesa;

        mao[idx] = cartaMesa;
        estado.cartaTrunfoMesa = cartaDois;
        if (estado.monte.length > 0) {
            estado.monte[0] = cartaDois;
        }

        el('areaTrocaDois').style.display = 'none';
        renderizarMinhaMao();
        atualizarTrunfoTela();
        mostrarAviso(`Você trocou o 2 pelo ${cartaMesa.valor} de ${cartaMesa.naipe}.`);
    }
}

function validarJogada(jogadorId, carta, mao) {
    if (!estado.maoAtiva || estado.processandoRodada) {
        return { valido: false, motivo: 'Aguarde o andamento da rodada.' };
    }
    if (estado.jogadorVez !== jogadorId) {
        return { valido: false, motivo: 'Não é a sua vez de jogar.' };
    }
    if (!mao.some(c => c.id === carta.id)) {
        return { valido: false, motivo: 'Carta não encontrada na mão.' };
    }

    if (carta.valor === 'Ás' && carta.naipe === estado.naipeTrunfo && !estado.seteDeTrunfoJogado) {
        const temOutra = mao.some(c => !(c.valor === 'Ás' && c.naipe === estado.naipeTrunfo));
        if (temOutra) {
            return {
                valido: false,
                motivo: 'O Ás de trunfo só pode ser jogado depois que o 7 de trunfo sair.'
            };
        }
    }

    if (carta.valor === '7' && carta.naipe === estado.naipeTrunfo) {
        if (estado.cartasNaMesa.length === 3 && mao.length > 1) {
            return {
                valido: false,
                motivo: 'O 7 de trunfo não pode ser jogado de fundo.'
            };
        }
    }

    return { valido: true };
}

function iniciarTimer(jogadorId) {
    pararTimer();
    if (!estado.maoAtiva || estado.processandoRodada) return;

    tempoRestante = 30;
    atualizarTimerTela(jogadorId, tempoRestante);

    intervaloTimer = setInterval(() => {
        tempoRestante--;
        if (tempoRestante >= 0) {
            atualizarTimerTela(jogadorId, tempoRestante);
        }
        if (tempoRestante <= 0) {
            pararTimer();
            jogadaAutomaticaTempo(jogadorId);
        }
    }, 1000);
}

function pararTimer() {
    if (intervaloTimer) {
        clearInterval(intervaloTimer);
        intervaloTimer = null;
    }
    for (let i = 0; i < 4; i++) {
        const timerEl = el(`timerP${i}`);
        if (timerEl) {
            timerEl.className = 'timer-jogador';
        }
    }
}

function atualizarTimerTela(jogadorId, segundos) {
    for (let i = 0; i < 4; i++) {
        const timerEl = el(`timerP${i}`);
        if (!timerEl) continue;

        if (i === jogadorId) {
            timerEl.textContent = `${segundos}s`;
            timerEl.className = segundos <= 10 ? 'timer-jogador ativo alerta' : 'timer-jogador ativo';
        } else {
            timerEl.className = 'timer-jogador';
        }
    }
}

function jogadaAutomaticaTempo(jogadorId) {
    if (bloqueioJogada || !estado.maoAtiva || estado.processandoRodada || estado.jogadorVez !== jogadorId) return;

    const mao = estado.jogadores[jogadorId].mao;
    if (mao.length === 0) return;

    bloqueioJogada = true;
    const validas = mao.filter(c => validarJogada(jogadorId, c, mao).valido);
    const opcoes = validas.length > 0 ? validas : mao;
    const escolhida = opcoes[Math.floor(Math.random() * opcoes.length)];

    mao.splice(mao.indexOf(escolhida), 1);
    mostrarAviso('Tempo esgotado! Uma carta foi selecionada automaticamente.');
    registrarJogada(jogadorId, escolhida);
    bloqueioJogada = false;
}

function jogarCartaUsuario(indice) {
    if (bloqueioJogada || !estado.maoAtiva || estado.processandoRodada) return;
    if (estado.jogadorVez !== 0) {
        mostrarAviso('Aguarde sua vez de jogar.');
        return;
    }

    const mao = estado.jogadores[0].mao;
    const carta = mao[indice];
    if (!carta) return;

    const checagem = validarJogada(0, carta, mao);
    if (!checagem.valido) {
        mostrarAviso(checagem.motivo);
        return;
    }

    bloqueioJogada = true;
    pararTimer();
    mao.splice(indice, 1);
    registrarJogada(0, carta);
    bloqueioJogada = false;
}

function registrarJogada(jogadorId, carta) {
    estado.primeiraJogadaFeita = true;
    el('areaTrocaDois').style.display = 'none';
    pararTimer();

    if (carta.valor === '7' && carta.naipe === estado.naipeTrunfo) {
        estado.seteDeTrunfoJogado = true;
    }

    estado.cartasNaMesa.push({ jogadorId, carta });
    renderizarCartaMesa(jogadorId, carta);

    if (jogadorId === 0) {
        renderizarMinhaMao();
    } else {
        renderizarOponentes();
    }

    if (estado.cartasNaMesa.length === 4) {
        estado.processandoRodada = true;
        setTimeout(finalizarRodada, 900);
    } else {
        estado.jogadorVez = (estado.jogadorVez + 1) % 4;
        atualizarTurno(estado.jogadorVez);
        if (estado.jogadorVez !== 0) {
            agendarJogadaBot();
        }
    }
}

function agendarJogadaBot() {
    if (!estado.maoAtiva || estado.processandoRodada) return;
    const botId = estado.jogadorVez;
    if (botId === 0) return;

    setTimeout(() => {
        if (!estado.maoAtiva || estado.processandoRodada || estado.jogadorVez !== botId) return;

        const mao = estado.jogadores[botId].mao;
        if (mao.length === 0) return;

        const validas = mao.filter(c => validarJogada(botId, c, mao).valido);
        const opcoes = validas.length > 0 ? validas : mao;
        const escolhida = escolherCartaBot(botId, opcoes);

        mao.splice(mao.indexOf(escolhida), 1);
        registrarJogada(botId, escolhida);
    }, 650);
}

function escolherCartaBot(botId, opcoes) {
    const mesa = estado.cartasNaMesa;
    const trunfo = estado.naipeTrunfo;
    const minhaDupla = estado.jogadores[botId].dupla;

    if (mesa.length === 0) {
        const semPontos = opcoes.filter(c => c.pontos === 0 && c.naipe !== trunfo);
        if (semPontos.length > 0) return semPontos[0];
        return opcoes.slice().sort((a, b) => a.forca - b.forca)[0];
    }

    const melhorNaMesa = calcularVencedorMesa(mesa, trunfo);
    const parceiroVencendo = estado.jogadores[melhorNaMesa.jogadorId].dupla === minhaDupla;

    const ultima = mesa[mesa.length - 1];
    if (estado.jogadores[ultima.jogadorId].dupla === minhaDupla &&
        ultima.carta.valor === '7' && ultima.carta.naipe === trunfo) {
        const semAs = opcoes.filter(c => !(c.valor === 'Ás' && c.naipe === trunfo));
        if (semAs.length > 0) opcoes = semAs;
    }

    if (parceiroVencendo) {
        const paraCarregar = opcoes.find(c => c.pontos > 0 && c.naipe !== trunfo);
        if (paraCarregar) return paraCarregar;
        return opcoes.slice().sort((a, b) => a.forca - b.forca)[0];
    }

    const naipeSaida = mesa[0].carta.naipe;
    const vencedoras = opcoes.filter(c => compararCartas(c, melhorNaMesa.carta, naipeSaida, trunfo) > 0);
    if (vencedoras.length > 0) {
        return vencedoras.sort((a, b) => a.forca - b.forca)[0];
    }

    const descartes = opcoes.filter(c => c.naipe !== trunfo && c.pontos === 0);
    if (descartes.length > 0) return descartes[0];
    return opcoes.slice().sort((a, b) => a.forca - b.forca)[0];
}

function compararCartas(cartaA, cartaB, naipeSaida, trunfo) {
    const aTrunfo = cartaA.naipe === trunfo;
    const bTrunfo = cartaB.naipe === trunfo;

    if (aTrunfo && !bTrunfo) return 1;
    if (!aTrunfo && bTrunfo) return -1;
    if (aTrunfo && bTrunfo) return cartaA.forca - cartaB.forca;

    const aSaida = cartaA.naipe === naipeSaida;
    const bSaida = cartaB.naipe === naipeSaida;

    if (aSaida && !bSaida) return 1;
    if (!aSaida && bSaida) return -1;
    if (aSaida && bSaida) return cartaA.forca - cartaB.forca;

    return 0;
}

function calcularVencedorMesa(mesa, trunfo) {
    let vencedor = mesa[0];
    const naipeSaida = mesa[0].carta.naipe;
    for (let i = 1; i < mesa.length; i++) {
        if (compararCartas(mesa[i].carta, vencedor.carta, naipeSaida, trunfo) > 0) {
            vencedor = mesa[i];
        }
    }
    return vencedor;
}

function verificarHeley(mesa, trunfo) {
    for (let i = 0; i < mesa.length - 1; i++) {
        const atual = mesa[i];
        const seguinte = mesa[i + 1];

        const seteTrunfo = atual.carta.valor === '7' && atual.carta.naipe === trunfo;
        const asTrunfo = seguinte.carta.valor === 'Ás' && seguinte.carta.naipe === trunfo;

        if (seteTrunfo && asTrunfo) {
            const dupla7 = estado.jogadores[atual.jogadorId].dupla;
            const duplaAs = estado.jogadores[seguinte.jogadorId].dupla;
            const pts = 1 * estado.multiplicador;

            if (dupla7 === duplaAs) {
                return {
                    tipo: 'amigo',
                    dupla: duplaAs === 1 ? 2 : 1,
                    pontos: pts
                };
            }
            return {
                tipo: 'normal',
                dupla: duplaAs,
                pontos: pts
            };
        }
    }
    return null;
}

function finalizarRodada() {
    pararTimer();
    const jogadaVencedora = calcularVencedorMesa(estado.cartasNaMesa, estado.naipeTrunfo);
    const vencedorId = jogadaVencedora.jogadorId;
    const duplaVencedora = estado.jogadores[vencedorId].dupla;

    const spot = el(`mesaP${vencedorId}`);
    if (spot && spot.firstElementChild) {
        spot.firstElementChild.classList.add('vencedora');
    }

    const heley = verificarHeley(estado.cartasNaMesa, estado.naipeTrunfo);
    if (heley) {
        if (heley.dupla === 1) {
            estado.placarPartida.dupla1 += heley.pontos;
        } else {
            estado.placarPartida.dupla2 += heley.pontos;
        }
        const nomeDupla = heley.dupla === 1 ? 'Dupla 1' : 'Dupla 2';
        if (heley.tipo === 'amigo') {
            mostrarAviso(`Heley de amigo! +${heley.pontos} pt(s) para a ${nomeDupla}.`);
        } else {
            mostrarAviso(`Heley! +${heley.pontos} pt(s) para a ${nomeDupla}.`);
        }
        atualizarPlacarTela();

        if (verificarVitoriaPartida()) {
            limparMesa();
            estado.processandoRodada = false;
            return;
        }
    }

    let somaPontos = 0;
    for (const item of estado.cartasNaMesa) {
        somaPontos += item.carta.pontos;
    }
    if (duplaVencedora === 1) {
        estado.pontosMao.dupla1 += somaPontos;
    } else {
        estado.pontosMao.dupla2 += somaPontos;
    }
    atualizarPlacarTela();

    if (!heley) {
        mostrarAviso(`${estado.jogadores[vencedorId].nome} venceu a rodada (+${somaPontos} pts).`);
    }

    setTimeout(() => {
        limparMesa();
        comprarCartas(vencedorId);

        estado.jogadorVez = vencedorId;
        estado.cartasNaMesa = [];
        estado.processandoRodada = false;

        const totalRestante = estado.jogadores.reduce((soma, j) => soma + j.mao.length, 0);
        if (totalRestante === 0) {
            finalizarMao();
        } else {
            atualizarTurno(estado.jogadorVez);
            if (estado.jogadorVez !== 0) {
                agendarJogadaBot();
            }
        }
    }, 1100);
}

function comprarCartas(vencedorId) {
    if (estado.monte.length === 0) return;

    for (let i = 0; i < 4; i++) {
        const jId = (vencedorId + i) % 4;
        if (estado.monte.length > 0) {
            estado.jogadores[jId].mao.push(estado.monte.pop());
            if (estado.monte.length === 0) {
                estado.cartaTrunfoMesa = null;
                atualizarTrunfoTela();
            }
        }
    }

    atualizarMonteTela();
    renderizarMinhaMao();
    renderizarOponentes();
}

function finalizarMao() {
    pararTimer();
    estado.maoAtiva = false;
    const pts1 = estado.pontosMao.dupla1;
    const pts2 = estado.pontosMao.dupla2;
    const mult = estado.multiplicador;

    if (pts1 === 120) {
        encerrarPartida(1, 'Dupla 1 fez 120 pontos na rodada!');
        return;
    }
    if (pts2 === 120) {
        encerrarPartida(2, 'Dupla 2 fez 120 pontos na rodada!');
        return;
    }

    if (pts1 > pts2) {
        let ganho = 1 * mult;
        if (pts2 < 31) {
            ganho += 1 * mult;
            mostrarAviso(`Capote! Dupla 1 venceu por ${pts1} x ${pts2} (+${ganho} pts).`);
        } else {
            mostrarAviso(`Dupla 1 venceu a mão por ${pts1} x ${pts2} (+${ganho} pt).`);
        }
        estado.placarPartida.dupla1 += ganho;
    } else if (pts2 > pts1) {
        let ganho = 1 * mult;
        if (pts1 < 31) {
            ganho += 1 * mult;
            mostrarAviso(`Capote! Dupla 2 venceu por ${pts2} x ${pts1} (+${ganho} pts).`);
        } else {
            mostrarAviso(`Dupla 2 venceu a mão por ${pts2} x ${pts1} (+${ganho} pt).`);
        }
        estado.placarPartida.dupla2 += ganho;
    } else {
        mostrarAviso('Empate em 60 x 60. Nenhum ponto adicionado.');
    }

    atualizarPlacarTela();

    if (!verificarVitoriaPartida()) {
        setTimeout(prepararMao, 2000);
    }
}

function verificarVitoriaPartida() {
    if (estado.placarPartida.dupla1 >= 4) {
        encerrarPartida(1, `Dupla 1 chegou a ${estado.placarPartida.dupla1} pontos.`);
        return true;
    }
    if (estado.placarPartida.dupla2 >= 4) {
        encerrarPartida(2, `Dupla 2 chegou a ${estado.placarPartida.dupla2} pontos.`);
        return true;
    }
    return false;
}

function encerrarPartida(dupla, motivo) {
    pararTimer();
    estado.partidaEncerrada = true;
    estado.maoAtiva = false;

    el('tituloVitoria').textContent = dupla === 1 ? 'Vitória da sua dupla!' : 'Vitória dos adversários';
    el('textoVitoria').textContent = motivo;
    el('placarFinal').textContent = `${estado.placarPartida.dupla1} x ${estado.placarPartida.dupla2}`;
    el('modalVitoria').style.display = 'flex';
}

function prepararMao() {
    pararTimer();
    estado.maoAtiva = false;
    estado.cartasNaMesa = [];
    estado.cartaTrunfoMesa = null;
    estado.naipeTrunfo = null;
    estado.multiplicador = 1;
    estado.seteDeTrunfoJogado = false;
    estado.pontosMao = { dupla1: 0, dupla2: 0 };

    for (const j of estado.jogadores) {
        j.mao = [];
    }

    el('painelInicio').style.display = 'block';
    el('areaTrocaDois').style.display = 'none';
    el('maoP1').innerHTML = '';
    el('maoP2').innerHTML = '';
    el('maoP3').innerHTML = '';

    renderizarMinhaMao();
    atualizarTrunfoTela();
    atualizarMonteTela();
    atualizarPlacarTela();
}

function reiniciarPartida() {
    estado.placarPartida = { dupla1: 0, dupla2: 0 };
    estado.partidaEncerrada = false;
    estado.jogadorVez = 0;
    el('modalVitoria').style.display = 'none';
    prepararMao();
}

function criarElementoCarta(carta, interativa, bloqueada, motivo, onClick) {
    const div = document.createElement('div');
    const simbolo = SIMBOLOS_NAIPES[carta.naipe];
    const classeNaipe = `naipe-${carta.naipe.toLowerCase()}`;

    div.className = `carta ${classeNaipe}`;
    if (interativa) div.classList.add('jogavel');
    if (bloqueada) div.classList.add('bloqueada');
    if (motivo) div.title = motivo;

    div.innerHTML = `
        <div class="carta-topo">${carta.valor} ${simbolo}</div>
        <div class="carta-centro">${simbolo}</div>
        ${bloqueada ? '<span class="carta-bloqueio-tag">Bloq.</span>' : ''}
        <div class="carta-pontos">${carta.pontos > 0 ? carta.pontos + 'p' : ''}</div>
        <div class="carta-base">${carta.valor} ${simbolo}</div>
    `;

    if (onClick) {
        div.addEventListener('click', onClick);
    }
    return div;
}

function renderizarMinhaMao() {
    const container = el('minhaMao');
    const mao = estado.jogadores[0].mao;
    container.innerHTML = '';

    if (mao.length === 0) {
        const p = document.createElement('p');
        p.className = 'aviso-vazio';
        p.textContent = 'Escolha CORTAR ou BATER para receber suas 3 cartas.';
        container.appendChild(p);
        return;
    }

    mao.forEach((carta, idx) => {
        const podeJogar = estado.jogadorVez === 0 && !estado.processandoRodada;
        const asBloqueado = carta.valor === 'Ás' &&
            carta.naipe === estado.naipeTrunfo &&
            !estado.seteDeTrunfoJogado &&
            mao.some(c => !(c.valor === 'Ás' && c.naipe === estado.naipeTrunfo));
        const seteBloqueado = podeJogar &&
            carta.valor === '7' &&
            carta.naipe === estado.naipeTrunfo &&
            estado.cartasNaMesa.length === 3 &&
            mao.length > 1;

        const bloqueada = estado.maoAtiva && (asBloqueado || seteBloqueado);
        let motivo = '';
        if (asBloqueado) {
            motivo = 'O Ás de trunfo só pode ser jogado depois que o 7 de trunfo sair.';
        } else if (seteBloqueado) {
            motivo = 'O 7 de trunfo não pode ser jogado de fundo.';
        }

        const cartaEl = criarElementoCarta(
            carta,
            podeJogar,
            bloqueada,
            motivo,
            () => jogarCartaUsuario(idx)
        );
        cartaEl.classList.add('carta-animada');
        container.appendChild(cartaEl);
    });
}

function renderizarOponentes() {
    for (let i = 1; i <= 3; i++) {
        const container = el(`maoP${i}`);
        container.innerHTML = '';
        for (let c = 0; c < estado.jogadores[i].mao.length; c++) {
            const verso = document.createElement('div');
            verso.className = 'carta carta-verso';
            container.appendChild(verso);
        }
    }
}

function renderizarCartaMesa(jogadorId, carta) {
    const spot = el(`mesaP${jogadorId}`);
    if (!spot) return;
    spot.innerHTML = '';
    const cartaEl = criarElementoCarta(carta, false, false, '', null);
    cartaEl.classList.add('carta-animada');
    spot.appendChild(cartaEl);
}

function limparMesa() {
    for (let i = 0; i < 4; i++) {
        const spot = el(`mesaP${i}`);
        if (spot) spot.innerHTML = '';
    }
}

function atualizarTrunfoTela() {
    const iconeEl = el('iconeTrunfo');
    const nomeEl = el('nomeTrunfo');
    const multEl = el('tagMultiplicador');
    const cartaSlot = el('cartaTrunfoMesa');

    if (!estado.naipeTrunfo) {
        iconeEl.textContent = '?';
        iconeEl.className = '';
        nomeEl.textContent = 'Aguardando';
        multEl.textContent = 'Normal (x1)';
        multEl.className = 'multiplicador';
        cartaSlot.innerHTML = '<span>Trunfo</span>';
        return;
    }

    iconeEl.textContent = SIMBOLOS_NAIPES[estado.naipeTrunfo];
    iconeEl.className = `naipe-${estado.naipeTrunfo.toLowerCase()}`;
    nomeEl.textContent = estado.naipeTrunfo;

    if (estado.multiplicador === 2) {
        multEl.textContent = 'Batida (x2)';
        multEl.className = 'multiplicador batida';
    } else {
        multEl.textContent = 'Normal (x1)';
        multEl.className = 'multiplicador';
    }

    if (estado.cartaTrunfoMesa) {
        cartaSlot.innerHTML = '';
        const cartaEl = criarElementoCarta(estado.cartaTrunfoMesa, false, false, '', null);
        cartaEl.style.width = '58px';
        cartaEl.style.height = '84px';
        cartaSlot.appendChild(cartaEl);
    } else {
        cartaSlot.innerHTML = '<span>Vazio</span>';
    }
}

function atualizarMonteTela() {
    el('qtdMonte').textContent = estado.maoAtiva ? estado.monte.length : 40;
}

function atualizarPlacarTela() {
    el('placarDupla1').textContent = estado.placarPartida.dupla1;
    el('placarDupla2').textContent = estado.placarPartida.dupla2;
    el('pontosMao1').textContent = estado.pontosMao.dupla1;
    el('pontosMao2').textContent = estado.pontosMao.dupla2;
}

function atualizarTurno(jogadorId) {
    for (let i = 0; i < 4; i++) {
        const info = el(`infoP${i}`);
        if (i === jogadorId) {
            info.classList.add('ativo');
        } else {
            info.classList.remove('ativo');
        }
    }

    const minhaMao = el('minhaMao');
    if (jogadorId === 0 && estado.maoAtiva && !estado.processandoRodada) {
        minhaMao.classList.add('minha-vez');
    } else {
        minhaMao.classList.remove('minha-vez');
    }

    renderizarMinhaMao();

    if (estado.maoAtiva && !estado.processandoRodada) {
        iniciarTimer(jogadorId);
    }
}

function mostrarAviso(texto) {
    const aviso = el('avisoJogo');
    aviso.textContent = texto;
    aviso.classList.add('visivel');

    if (timeoutAviso) clearTimeout(timeoutAviso);
    timeoutAviso = setTimeout(() => {
        aviso.classList.remove('visivel');
    }, 3200);
}

window.addEventListener('DOMContentLoaded', () => {
    el('btnCortar').addEventListener('click', cortarBaralho);
    el('btnBater').addEventListener('click', baterJogo);
    el('btnTrocarDois').addEventListener('click', trocarDoisUsuario);
    el('btnNovaPartida').addEventListener('click', reiniciarPartida);

    el('btnRegras').addEventListener('click', () => {
        el('modalRegras').style.display = 'flex';
    });
    el('btnFecharRegras').addEventListener('click', () => {
        el('modalRegras').style.display = 'none';
    });

    prepararMao();
});
