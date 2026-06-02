export default async function handler(req, res) {
  // Solo permitir POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'TU_API_KEY_DE_GEMINI_AQUI') {
    return res.status(500).json({
      error: 'API Key de Gemini no configurada. Agrega tu GEMINI_API_KEY en las variables de entorno de Vercel.'
    });
  }

  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'El mensaje es requerido' });
    }

    // Construir el historial de conversación para Gemini
    const contents = [];

    // System instruction como primer mensaje del usuario
    const systemPrompt = `Eres el asistente virtual de InnovVentas, una empresa especializada en la comercialización de productos tecnológicos. Tu nombre es "Asistente InnovVentas".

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

    // Agregar historial previo si existe
    if (history && history.length > 0) {
      for (const msg of history) {
        contents.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }]
        });
      }
    }

    // Agregar el mensaje actual del usuario
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    // Llamada a la API de Gemini
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemPrompt }]
          },
          contents: contents,
          generationConfig: {
            temperature: 0.7,
            topP: 0.9,
            topK: 40,
            maxOutputTokens: 500
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' }
          ]
        })
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Gemini API error:', errorData);
      return res.status(response.status).json({
        error: 'Error al comunicarse con el servicio de IA',
        details: errorData.error?.message || 'Error desconocido'
      });
    }

    const data = await response.json();

    // Extraer la respuesta del modelo
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text
      || 'Lo siento, no pude procesar tu consulta. Por favor, intenta de nuevo o contacta a nuestro equipo de soporte.';

    return res.status(200).json({ reply });

  } catch (error) {
    console.error('Server error:', error);
    return res.status(500).json({
      error: 'Error interno del servidor. Por favor, intenta de nuevo más tarde.'
    });
  }
}
