
export interface QAPair {
  question: string;
  answer: string;
}

export interface AnalysisResult {
  ocrResult: string;
  qaSet: QAPair[];
}
