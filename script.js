/* ============================================
   InnovVentas — Chatbot & Site Interactions
   ============================================ */

(function () {
  'use strict';

  // =============================================
  // CONFIGURACIÓN — Pon tu API Key de Gemini aquí
  // =============================================
  const GEMINI_API_KEY = 'AQ.Ab8RN6IJqxm4DSjPvpqg7TTnjjhOpfMW6QkNWPf1JOoI9Xmu1g';
  const GEMINI_MODEL = 'gemini-2.5-flash';
  const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  // === System Prompt del chatbot ===
  const SYSTEM_PROMPT = `Eres el asistente virtual de InnovVentas, una empresa especializada en la comercialización de productos tecnológicos. Tu nombre es "Asistente InnovVentas".

REGLAS DE COMPORTAMIENTO:
- Responde SIEMPRE en español de forma profesional, clara y concisa.
- Sé amable y servicial, pero mantén un tono corporativo.
- No uses emojis excesivos, máximo 1 por mensaje si es necesario.
- Si no sabes algo, ofrece contactar con un agente humano.
- Respuestas cortas y directas, máximo 3 párrafos.

CATÁLOGO DE PRODUCTOS:
1. Laptop ProTech X1 - $899.99 - Intel i7, 16GB RAM, 512GB SSD, Pantalla 15.6" FHD
2. Smartphone Galaxy Ultra S24 - $1,199.99 - 256GB, Cámara 200MP, AMOLED 6.8"
3. Tablet CreaPad Pro - $649.99 - Apple M2, 128GB, Pantalla 11" Liquid Retina
4. Auriculares SoundMax Pro - $249.99 - Cancelación de ruido activa, 30h batería
5. Monitor UltraWide 34" - $599.99 - 3440x1440, 144Hz, HDR400, USB-C
6. Teclado MechForce RGB - $129.99 - Switches mecánicos, RGB, inalámbrico
7. Mouse ErgoClick Pro - $79.99 - Ergonómico, 25000 DPI, Bluetooth + USB
8. Webcam StreamHD 4K - $189.99 - 4K 30fps, Autoenfoque, Micrófono integrado
9. Disco SSD NVMe 1TB - $109.99 - Lectura 7000 MB/s, PCIe Gen4
10. Cargador Universal 100W - $59.99 - GaN, USB-C PD, 4 puertos

MÉTODOS DE PAGO:
- Tarjeta de crédito/débito (Visa, Mastercard, American Express)
- PayPal
- Transferencia bancaria
- Pago en cuotas (3, 6 y 12 meses sin intereses con tarjetas participantes)
- Pago contra entrega (solo en zonas seleccionadas)

ENVÍO:
- Envío estándar: 5-7 días hábiles (gratis en compras mayores a $100)
- Envío express: 2-3 días hábiles ($9.99)
- Envío mismo día: disponible en Lima Metropolitana ($14.99)
- Seguimiento en tiempo real disponible

GARANTÍA Y DEVOLUCIONES:
- Garantía de 1 año en todos los productos
- Garantía extendida disponible por 2 años adicionales
- Devoluciones aceptadas dentro de los 30 días posteriores a la compra
- El producto debe estar en su empaque original y sin daños

SOPORTE TÉCNICO:
- Chat en vivo: 24/7
- Teléfono: +51 1 234-5678 (Lun-Vie 8am-8pm)
- Email: soporte@innovventas.com
- Centro de servicio técnico en Lima

Si el usuario pregunta algo fuera de tu conocimiento sobre la empresa, sugiere contactar al equipo de soporte.`;

  // === DOM Elements ===
  const chatToggle = document.getElementById('chatToggle');
  const chatWindow = document.getElementById('chatWindow');
  const chatClose = document.getElementById('chatClose');
  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');
  const chatBadge = document.getElementById('chatBadge');
  const navbar = document.getElementById('navbar');
  const navChatBtn = document.getElementById('navChatBtn');
  const heroChatBtn = document.getElementById('heroChatBtn');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');

  // === State ===
  let isChatOpen = false;
  let isLoading = false;
  let conversationHistory = [];
  let badgeDismissed = false;

  // === Quick Replies (se muestran al inicio) ===
  const quickReplies = [
    '¿Qué productos tienen disponibles?',
    '¿Cuáles son los métodos de pago?',
    '¿Cuánto tarda el envío?',
    '¿Tienen garantía?'
  ];

  // ============================================
  // GEMINI API — Llamada directa desde el navegador
  // ============================================

  async function callGemini(userMessage, retryCount = 0) {
    // Construir el historial de conversación
    const contents = [];

    // Agregar historial previo (últimos 6 mensajes para contexto)
    const recentHistory = conversationHistory.slice(-6);
    for (const msg of recentHistory) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      });
    }

    // Agregar el mensaje actual del usuario
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }]
    });

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: contents,
        generationConfig: {
          temperature: 0.7,
          topP: 0.9,
          topK: 40,
          maxOutputTokens: 300
        }
      })
    });

    // Si es error 429 (rate limit), reintentar con espera
    if (response.status === 429 && retryCount < 3) {
      const waitTime = (retryCount + 1) * 2000; // 2s, 4s, 6s
      console.log(`Rate limit alcanzado. Reintentando en ${waitTime / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      return callGemini(userMessage, retryCount + 1);
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.error?.message || `Error HTTP ${response.status}`;
      console.error('Gemini API error:', errorMsg);

      if (response.status === 429) {
        throw new Error('RATE_LIMIT');
      }
      if (response.status === 400) {
        throw new Error('API_KEY_INVALID');
      }
      throw new Error(errorMsg);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text
      || 'Lo siento, no pude procesar tu consulta. Por favor, intenta de nuevo.';
  }

  // ============================================
  // CHATBOT CORE
  // ============================================

  function initChat() {
    addBotMessage(
      'Bienvenido a InnovVentas. Soy tu asistente virtual y estoy aquí para ayudarte con información sobre nuestros productos, métodos de pago, envíos y más. ¿En qué puedo asistirte?',
      true
    );
  }

  function toggleChat() {
    isChatOpen = !isChatOpen;
    chatWindow.classList.toggle('open', isChatOpen);
    chatToggle.classList.toggle('active', isChatOpen);

    if (isChatOpen) {
      if (!badgeDismissed) {
        chatBadge.style.display = 'none';
        badgeDismissed = true;
      }
      if (chatMessages.children.length === 0) {
        initChat();
      }
      setTimeout(() => chatInput.focus(), 300);
    }
  }

  function closeChat() {
    isChatOpen = false;
    chatWindow.classList.remove('open');
    chatToggle.classList.remove('active');
  }

  // === Renderizar mensajes ===
  function addBotMessage(text, withQuickReplies = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'message bot';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'IV';

    const contentDiv = document.createElement('div');

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.innerHTML = formatMessage(text);
    contentDiv.appendChild(bubble);

    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = getCurrentTime();
    contentDiv.appendChild(time);

    if (withQuickReplies) {
      const qrContainer = document.createElement('div');
      qrContainer.className = 'quick-replies';
      quickReplies.forEach(qr => {
        const btn = document.createElement('button');
        btn.className = 'quick-reply-btn';
        btn.textContent = qr;
        btn.addEventListener('click', () => {
          document.querySelectorAll('.quick-replies').forEach(el => el.remove());
          sendMessage(qr);
        });
        qrContainer.appendChild(btn);
      });
      contentDiv.appendChild(qrContainer);
    }

    wrapper.appendChild(avatar);
    wrapper.appendChild(contentDiv);
    chatMessages.appendChild(wrapper);
    scrollToBottom();
  }

  function addUserMessage(text) {
    const wrapper = document.createElement('div');
    wrapper.className = 'message user';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'Tú';

    const contentDiv = document.createElement('div');

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = text;
    contentDiv.appendChild(bubble);

    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = getCurrentTime();
    contentDiv.appendChild(time);

    wrapper.appendChild(avatar);
    wrapper.appendChild(contentDiv);
    chatMessages.appendChild(wrapper);
    scrollToBottom();
  }

  function showTypingIndicator() {
    const wrapper = document.createElement('div');
    wrapper.className = 'message bot';
    wrapper.id = 'typingIndicator';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'IV';

    const dots = document.createElement('div');
    dots.className = 'typing-dots';
    dots.innerHTML = '<span></span><span></span><span></span>';

    wrapper.appendChild(avatar);
    wrapper.appendChild(dots);
    chatMessages.appendChild(wrapper);
    scrollToBottom();
  }

  function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
  }

  // === Enviar mensaje ===
  async function sendMessage(text) {
    if (!text || text.trim() === '' || isLoading) return;

    const userText = text.trim();
    addUserMessage(userText);

    // Agregar al historial
    conversationHistory.push({ role: 'user', content: userText });

    chatInput.value = '';
    isLoading = true;
    chatSendBtn.disabled = true;

    showTypingIndicator();

    try {
      // Llamar directamente a Gemini desde el navegador
      const reply = await callGemini(userText);

      removeTypingIndicator();
      conversationHistory.push({ role: 'assistant', content: reply });
      addBotMessage(reply);

    } catch (error) {
      removeTypingIndicator();
      console.error('Chat error:', error);

      let errorMsg;
      if (error.message === 'RATE_LIMIT') {
        errorMsg = 'El servicio está temporalmente ocupado. Por favor, espera unos segundos e intenta de nuevo.';
      } else if (error.message === 'API_KEY_INVALID') {
        errorMsg = 'Error de configuración. La clave de API no es válida. Contacta al administrador.';
      } else {
        errorMsg = 'Lo siento, ocurrió un error al procesar tu consulta: ' + error.message;
      }
      addBotMessage(errorMsg);
    }

    isLoading = false;
    chatSendBtn.disabled = false;
    chatInput.focus();
  }

  // === Utilidades ===
  function formatMessage(text) {
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\n/g, '<br>');
    text = text.replace(/^- (.+)$/gm, '&bull; $1');
    return text;
  }

  function getCurrentTime() {
    return new Date().toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    });
  }

  // ============================================
  // SITE INTERACTIONS
  // ============================================

  // --- Navbar scroll effect ---
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 20);
  });

  // --- FAQ Accordion ---
  document.querySelectorAll('.faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.parentElement;
      const isActive = item.classList.contains('active');

      document.querySelectorAll('.faq-item').forEach(el => el.classList.remove('active'));

      if (!isActive) {
        item.classList.add('active');
      }
    });
  });

  // --- Product Add-to-Cart buttons ---
  document.querySelectorAll('.btn-add-cart').forEach(btn => {
    btn.addEventListener('click', () => {
      const product = btn.getAttribute('data-product');

      if (!isChatOpen) toggleChat();

      setTimeout(() => {
        sendMessage(`Me interesa el producto ${product}. ¿Podrías darme más información?`);
      }, 400);
    });
  });

  // --- Mobile Menu ---
  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      const navLinks = document.getElementById('navLinks');
      navLinks.style.display = navLinks.style.display === 'flex' ? 'none' : 'flex';
    });
  }

  // ============================================
  // EVENT LISTENERS
  // ============================================

  chatToggle.addEventListener('click', toggleChat);
  chatClose.addEventListener('click', closeChat);

  if (navChatBtn) {
    navChatBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!isChatOpen) toggleChat();
    });
  }

  if (heroChatBtn) {
    heroChatBtn.addEventListener('click', () => {
      if (!isChatOpen) toggleChat();
    });
  }

  chatSendBtn.addEventListener('click', () => sendMessage(chatInput.value));

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(chatInput.value);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isChatOpen) closeChat();
  });

  // ============================================
  // SMOOTH SCROLL
  // ============================================
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        const offset = 80;
        const top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

})();
