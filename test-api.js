// Test script to verify Gemini API integration
const testGeminiAPI = async () => {
  const API_KEY = 'AIzaSyA4oxphrBZj1jmLNe6xfl-5UryNEDoysfM';
  const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
  
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': API_KEY
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Explain how AI works in a few words"
              }
            ]
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    const result = await response.json();
    console.log('API Response:', result.candidates[0].content.parts[0].text);
    return result.candidates[0].content.parts[0].text;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
};

// Run the test
testGeminiAPI()
  .then(result => console.log('✅ API Test Successful:', result))
  .catch(error => console.error('❌ API Test Failed:', error));
