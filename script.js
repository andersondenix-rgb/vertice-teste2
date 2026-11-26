
"use strict";

// Dados salvos no navegador
let produtos = JSON.parse(localStorage.getItem("vertice_produtos")) || [];
let vendas = JSON.parse(localStorage.getItem("vertice_vendas")) || [];
let carrinho = [];

// Elementos e utilidades
const $ = id => document.getElementById(id);

const moeda = valor => Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
});

function salvarDados() {
    localStorage.setItem("vertice_produtos", JSON.stringify(produtos));
    localStorage.setItem("vertice_vendas", JSON.stringify(vendas));
}

// Navegação
document.querySelectorAll("[data-page]").forEach(botao => {
    botao.addEventListener("click", () => {
        document.querySelectorAll(".page").forEach(p => {
            p.classList.remove("active");
        });

        $(botao.dataset.page).classList.add("active");

        atualizarTudo();
    });
});

// Cadastro de produtos
$("formProduto").addEventListener("submit", evento => {
    evento.preventDefault();

    const nome = $("nome").value.trim();
    const codigo = $("codigo").value.trim().toUpperCase();
    const categoria = $("categoria").value.trim();
    const preco = Number($("preco").value);
    const estoque = Number($("estoque").value);

    if (produtos.some(p => p.codigo === codigo)) {
        alert("Este código já está cadastrado!");
        return;
    }

    if (preco <= 0 || estoque < 0 || !Number.isInteger(estoque)) {
        alert("Confira o preço e a quantidade em estoque.");
        return;
    }

    produtos.push({
        id: crypto.randomUUID(),
        nome,
        codigo,
        categoria,
        preco,
        estoque
    });

    salvarDados();
    $("formProduto").reset();
    atualizarTudo();

    alert("Produto cadastrado com sucesso!");
});

// Listagem de produtos
function renderizarProdutos() {
    const pesquisa = $("pesquisaProduto").value.toLowerCase();

    const filtrados = produtos.filter(p =>
        p.nome.toLowerCase().includes(pesquisa) ||
        p.codigo.toLowerCase().includes(pesquisa)
    );

    $("listaProdutos").innerHTML = filtrados.map(p => `
        <tr>
            <td>${escapar(p.nome)}</td>
            <td>${escapar(p.codigo)}</td>
            <td>${escapar(p.categoria)}</td>
            <td>${moeda(p.preco)}</td>
            <td>${p.estoque}</td>
            <td>
                <button data-excluir="${p.id}">Excluir</button>
            </td>
        </tr>
    `).join("") || `
        <tr><td colspan="6">Nenhum produto encontrado.</td></tr>
    `;
}

function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

$("listaProdutos").addEventListener("click", evento => {
    const botao = evento.target.closest("[data-excluir]");

    if (!botao) return;

    if (confirm("Deseja excluir este produto?")) {
        produtos = produtos.filter(p => p.id !== botao.dataset.excluir);
        carrinho = carrinho.filter(i => i.produtoId !== botao.dataset.excluir);

        salvarDados();
        atualizarTudo();
    }
});

$("pesquisaProduto").addEventListener("input", renderizarProdutos);

// Catálogo de vendas
function renderizarCatalogo() {
    const pesquisa = $("pesquisaVenda").value.toLowerCase();

    const disponiveis = produtos.filter(p =>
        p.estoque > 0 &&
        (p.nome.toLowerCase().includes(pesquisa) ||
         p.codigo.toLowerCase().includes(pesquisa))
    );

    $("catalogoVenda").innerHTML = disponiveis.map(p => `
        <article class="produto-card">
            <h3>${escapar(p.nome)}</h3>
            <p>${moeda(p.preco)}</p>
            <small>${p.estoque} unidades disponíveis</small>
            <button data-adicionar="${p.id}">Adicionar</button>
        </article>
    `).join("") || "<p>Nenhum produto disponível.</p>";
}

$("pesquisaVenda").addEventListener("input", renderizarCatalogo);

$("catalogoVenda").addEventListener("click", evento => {
    const botao = evento.target.closest("[data-adicionar]");
    if (botao) adicionarCarrinho(botao.dataset.adicionar);
});

// Carrinho
function adicionarCarrinho(id) {
    const produto = produtos.find(p => p.id === id);

    if (!produto || produto.estoque <= 0) {
        alert("Produto sem estoque!");
        return;
    }

    let item = carrinho.find(i => i.produtoId === id);

    if (item) {
        if (item.quantidade >= produto.estoque) {
            alert("Estoque insuficiente!");
            return;
        }
        item.quantidade++;
    } else {
        carrinho.push({ produtoId: id, quantidade: 1 });
    }

    renderizarCarrinho();
}

function renderizarCarrinho() {
    $("itensCarrinho").innerHTML = carrinho.map(item => {
        const produto = produtos.find(p => p.id === item.produtoId);

        return `
            <div class="item-carrinho">
                <span>${escapar(produto.nome)} (${item.quantidade})</span>
                <span>${moeda(produto.preco * item.quantidade)}</span>
                <button data-remover="${produto.id}">Remover</button>
            </div>
        `;
    }).join("") || "<p>Carrinho vazio.</p>";

    const subtotal = calcularSubtotal();
    const desconto = Math.max(0, Number($("desconto").value) || 0);
    const total = Math.max(0, subtotal - Math.min(desconto, subtotal));

    $("subtotal").textContent = moeda(subtotal);
    $("totalVenda").textContent = moeda(total);
}

function calcularSubtotal() {
    return carrinho.reduce((soma, item) => {
        const produto = produtos.find(p => p.id === item.produtoId);
        return soma + produto.preco * item.quantidade;
    }, 0);
}

$("itensCarrinho").addEventListener("click", evento => {
    const botao = evento.target.closest("[data-remover]");
    if (!botao) return;

    carrinho = carrinho.filter(i => i.produtoId !== botao.dataset.remover);
    renderizarCarrinho();
});

$("desconto").addEventListener("input", renderizarCarrinho);

// Finalização da venda
$("finalizarVenda").addEventListener("click", () => {
    if (!carrinho.length) {
        alert("Adicione produtos ao carrinho!");
        return;
    }

    const subtotal = calcularSubtotal();
    const desconto = Math.max(0, Number($("desconto").value) || 0);

    if (desconto > subtotal) {
        alert("O desconto não pode ser maior que o subtotal.");
        return;
    }

    // Confere novamente o estoque antes de vender
    for (const item of carrinho) {
        const produto = produtos.find(p => p.id === item.produtoId);

        if (!produto || produto.estoque < item.quantidade) {
            alert("Estoque insuficiente para concluir a venda.");
            return;
        }
    }

    const itensVendidos = carrinho.map(item => {
        const produto = produtos.find(p => p.id === item.produtoId);

        return {
            nome: produto.nome,
            quantidade: item.quantidade,
            preco: produto.preco
        };
    });

    const venda = {
        codigo: "VD-" + Date.now().toString().slice(-7),
        data: new Date().toLocaleString("pt-BR"),
        itens: itensVendidos,
        pagamento: $("pagamento").value,
        total: subtotal - desconto
    };

    carrinho.forEach(item => {
        const produto = produtos.find(p => p.id === item.produtoId);
        produto.estoque -= item.quantidade;
    });

    vendas.push(venda);
    carrinho = [];
    $("desconto").value = 0;

    salvarDados();
    atualizarTudo();

    alert("Venda finalizada com sucesso!");
});

// Histórico
function renderizarVendas() {
    $("listaVendas").innerHTML = [...vendas].reverse().map(v => `
        <tr>
            <td>${escapar(v.codigo)}</td>
            <td>${escapar(v.data)}</td>
            <td>${v.itens.reduce((soma, i) => soma + i.quantidade, 0)}</td>
            <td>${escapar(v.pagamento)}</td>
            <td>${moeda(v.total)}</td>
        </tr>
    `).join("") || `
        <tr><td colspan="5">Nenhuma venda registrada.</td></tr>
    `;
}

// Dashboard
function atualizarDashboard() {
    const faturamento = vendas.reduce((soma, v) => soma + v.total, 0);
    const estoque = produtos.reduce((soma, p) => soma + p.estoque, 0);

    $("faturamento").textContent = moeda(faturamento);
    $("totalVendas").textContent = vendas.length;
    $("totalProdutos").textContent = produtos.length;
    $("totalEstoque").textContent = estoque;
}

// Atualização geral
function atualizarTudo() {
    atualizarDashboard();
    renderizarProdutos();
    renderizarCatalogo();
    renderizarCarrinho();
    renderizarVendas();
}

// Inicialização
atualizarTudo();
