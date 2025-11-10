import { AnalysisResult } from '../types';
import { TABLE_ANALYSIS_PROMPT } from '../prompts';

interface OpenAIChatCompletionResponse {
  choices: Array<{
    message?: {
      content?: string | Array<{ type: string; text?: string }>;
    };
  }>;
  error?: { message?: string };
}

const MODEL = 'gpt-4o-mini';

const buildSchema = () => ({
  name: 'table_analysis',
  schema: {
    type: 'object',
    properties: {
      ocrResult: {
        type: 'string',
        description:
          "The full text extracted from the table in the image, preserving formatting like newlines.",
      },
      qaSet: {
        type: 'array',
        description: "A set of question and answer pairs derived from the table's content.",
        items: {
          type: 'object',
          properties: {
            question: {
              type: 'string',
              description: 'A question about the content of the table.',
            },
            answer: {
              type: 'string',
              description: "The corresponding answer based on the table's content.",
            },
          },
          required: ['question', 'answer'],
        },
      },
    },
    required: ['ocrResult', 'qaSet'],
    additionalProperties: false,
  },
});

function extractContent(response: OpenAIChatCompletionResponse): string {
  const choice = response.choices?.[0];
  if (!choice?.message) {
    throw new Error('The AI model did not return a valid response.');
  }

  const { content } = choice.message;
  if (Array.isArray(content)) {
    const textPart = content.find((part) => part.type === 'output_text' || part.type === 'text');
    if (textPart?.text) {
      return textPart.text;
    }
    throw new Error('The AI model response was missing text content.');
  }

  if (typeof content === 'string') {
    return content;
  }

  throw new Error('The AI model response was missing text content.');
}

export async function analyzeImageWithGPT(
  apiKey: string,
  base64Image: string,
  mimeType: string,
): Promise<AnalysisResult> {
  if (!apiKey) {
    throw new Error('API key is missing.');
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: 'system',
            content:
              'You are an expert assistant that analyzes tables in images. Always respond with valid JSON matching the provided schema.',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: TABLE_ANALYSIS_PROMPT },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${base64Image}` },
              },
            ],
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: buildSchema(),
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => undefined);
      const errorMessage =
        errorBody?.error?.message ?? 'Failed to analyze the image. The AI model could not process the request.';
      if (/invalid_api_key/i.test(errorMessage) || /Incorrect API key/i.test(errorMessage)) {
        throw new Error('Your API key is not valid. Please check it and try again.');
      }
      throw new Error(errorMessage);
    }

    const data: OpenAIChatCompletionResponse = await response.json();

    const rawContent = extractContent(data).trim();
    return JSON.parse(rawContent) as AnalysisResult;
  } catch (error) {
    console.error('Error analyzing image with GPT:', error);
    if (error instanceof Error && error.message) {
      throw error;
    }
    throw new Error('Failed to analyze the image. The AI model could not process the request.');
  }
}
