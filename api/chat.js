// api/chat.js
export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { messages, system } = req.body;
    
    // Validate input
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Invalid messages format' });
    }

    const KEY = process.env.GEMINI_API_KEY;
    if (!KEY) {
      console.error('GEMINI_API_KEY not set');
      return res.status(500).json({ error: 'API key configuration error' });
    }

    // Format messages for Gemini
    const contents = [];
    
    // Add system prompt as context if provided
    if (system) {
      contents.push({ 
        role: 'user', 
        parts: [{ text: `System context: ${system}` }] 
      });
      contents.push({ 
        role: 'model', 
        parts: [{ text: 'Understood. I will use this context.' }] 
      });
    }

    // Add conversation history
    messages.forEach(m => {
      if (m.content && m.content.trim()) {
        contents.push({ 
          role: m.role === 'assistant' ? 'model' : 'user', 
          parts: [{ text: m.content }] 
        });
      }
    });

    // Ensure we have at least one message
    if (contents.length === 0) {
      return res.status(400).json({ error: 'No valid messages' });
    }

    console.log('Sending to Gemini:', JSON.stringify(contents, null, 2));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${KEY}`,
      {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          contents,
          generationConfig: { 
            maxOutputTokens: 300,
            temperature: 0.7,
            topP: 0.95,
            topK: 40
          },
          safetySettings: [
            {
              category: "HARM_CATEGORY_HARASSMENT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_HATE_SPEECH",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            },
            {
              category: "HARM_CATEGORY_DANGEROUS_CONTENT",
              threshold: "BLOCK_MEDIUM_AND_ABOVE"
            }
          ]
        })
      }
    );

    const data = await response.json();
    
    // Log for debugging
    console.log('Gemini response:', JSON.stringify(data, null, 2));

    // Check for errors
    if (data.error) {
      console.error('Gemini API error:', data.error);
      return res.status(502).json({ 
        error: 'AI service error',
        details: data.error.message 
      });
    }

    // Extract text from response
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!text) {
      // Check if blocked by safety
      const blockReason = data?.candidates?.[0]?.finishReason;
      if (blockReason === 'SAFETY') {
        return res.status(400).json({ 
          error: 'Content blocked by safety filters',
          details: 'Please rephrase your message'
        });
      }
      
      return res.status(502).json({ 
        error: 'Empty AI response',
        details: 'No text generated'
      });
    }

    return res.status(200).json({ reply: text });

  } catch (e) {
    console.error('Server error:', e);
    return res.status(500).json({ 
      error: 'Server error',
      details: e.message 
    });
  }
}