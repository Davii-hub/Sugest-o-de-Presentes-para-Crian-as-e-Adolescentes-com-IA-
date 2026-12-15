const form = document.getElementById("gift-form");
const resposta = document.getElementById("resposta");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  resposta.textContent = "Gerando sugestão de presente... 🎁";

  const dados = Object.fromEntries(new FormData(form));

  try {
    const r = await fetch("/api/gift", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });

    const data = await r.json();
    resposta.textContent = data.result || "Sem resposta da IA.";
  } catch {
    resposta.textContent = "Erro ao conectar ao servidor.";
  }
});
