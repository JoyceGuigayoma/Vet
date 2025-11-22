import { GoogleGenerativeAI } from "@google/generative-ai";
import Constants from "expo-constants";

const GEMINI_API_KEY =
  Constants.expoConfig?.extra?.GEMINI_API_KEY ||
  Constants.manifest?.extra?.GEMINI_API_KEY;

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

export async function getGeminiResponse(prompt) {
  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    console.log("Gemini response:", text);
    return text;
  } catch (error) {
    console.error("Gemini API error:", error);
    return "An error occurred while fetching Gemini response.";
  }
}
