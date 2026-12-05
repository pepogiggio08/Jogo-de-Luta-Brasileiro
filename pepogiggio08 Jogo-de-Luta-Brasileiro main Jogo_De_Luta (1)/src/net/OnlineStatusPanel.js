// Painel HTML por cima do jogo com o estado da conexão e o
// link da sala (HTML permite selecionar e copiar o link).
export default class OnlineStatusPanel {
    constructor() {
        this.element = document.createElement("div");
        this.element.className = "online-status";
        document.body.appendChild(this.element);
    }

    show(message, link = null) {
        this.element.replaceChildren();
        this.element.hidden = false;

        const text = document.createElement("p");
        text.textContent = message;
        this.element.appendChild(text);

        if (!link) return;

        const input = document.createElement("input");
        input.readOnly = true;
        input.value = link;
        input.addEventListener("focus", () => input.select());

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Copiar link";
        button.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(link);
                button.textContent = "Copiado!";
            } catch {
                input.select();
            }
        });

        this.element.append(input, button);
    }

    hide() {
        this.element.hidden = true;
    }

    destroy() {
        this.element.remove();
    }
}
