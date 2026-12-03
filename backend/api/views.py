import time
import os
from io import BytesIO
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from pypdf import PdfReader
from rest_framework import status
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView


class BulletRewrite(BaseModel):
    original: str = Field(description="Original bullet point from the resume")
    improved: str = Field(description="Action-verb + impact-focused rewrite using placeholders like [X%] only when metrics are absent")
    rationale: str = Field(description="Why this rewrite improves recruiter clarity or ATS alignment")


class ResumeAnalysisSchema(BaseModel):
    ats_score: int = Field(ge=0, le=100, description="Estimated ATS & role alignment score from 0 to 100")
    summary_rewrite: str = Field(description="Concise, high-impact summary tailored to the target role")
    strengths: list[str] = Field(description="3 to 5 core strengths supported by the resume")
    missing_keywords: list[str] = Field(description="Relevant skills or keywords from the target role/JD not clearly present")
    bullet_rewrites: list[BulletRewrite] = Field(description="Up to 6 concrete bullet rewrites grounded in the resume")
    quick_wins: list[str] = Field(description="3 to 4 practical formatting or positioning improvements")


def extract_text_from_pdf(uploaded_file) -> str:
    reader = PdfReader(BytesIO(uploaded_file.read()))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages).strip()


class HealthCheckView(APIView):
    def get(self, request):
        return Response({"status": "ok", "service": "ai-resume-improver"})


class ImproveResumeView(APIView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request):
        resume_text = (request.data.get("resume_text") or "").strip()
        target_role = (request.data.get("target_role") or "").strip()
        job_description = (request.data.get("job_description") or "").strip()
        uploaded_file = request.FILES.get("resume_file")

        if uploaded_file and not resume_text:
            if uploaded_file.name.lower().endswith(".pdf"):
                try:
                    resume_text = extract_text_from_pdf(uploaded_file)
                except Exception as exc:
                    return Response(
                        {"error": f"Failed to parse PDF: {exc}"},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            else:
                try:
                    resume_text = uploaded_file.read().decode("utf-8", errors="ignore").strip()
                except Exception as exc:
                    return Response(
                        {"error": f"Failed to read uploaded file: {exc}"},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

        if not resume_text:
            return Response(
                {"error": "Please provide resume text or upload a PDF/TXT resume."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            return Response(
                {"error": "GEMINI_API_KEY is not configured on the server."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        model_name = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen")

        prompt = f"""Target Role: {target_role or "Not specified"}

Job Description:
{job_description or "Not provided — evaluate against strong industry standards for the target role."}

Candidate Resume:
{resume_text[:18000]}
"""

        system_instruction = (
            "You are an experienced technical recruiter and resume strategist. "
            "Be concise, concrete, and strictly grounded in the provided resume. "
            "Never invent experience, tools, or metrics; when impact numbers are missing, "
            "use bracketed placeholders like [X%] or [N users]."
        )

        try:
            client = genai.Client(api_key=api_key)

            max_attempts = 3

            for attempt in range(max_attempts):
                try:
                    response = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            response_mime_type="application/json",
                            response_schema=ResumeAnalysisSchema,
                            temperature=0.25,
                        ),
                    )

                    parsed = ResumeAnalysisSchema.model_validate_json(response.text)

                    return Response(
                        parsed.model_dump(),
                        status=status.HTTP_200_OK
                    )

                except Exception as exc:
                    error_message = str(exc)

                    retryable = any(
                        code in error_message
                        for code in [
                            "503",
                            "UNAVAILABLE",
                            "429",
                            "RESOURCE_EXHAUSTED",
                            "500",
                            "INTERNAL",
                            "504",
                        ]
                    )

                    if retryable and attempt < max_attempts - 1:
                        wait_time = 2 ** (attempt + 1)
                        time.sleep(wait_time)
                        continue

                    if "503" in error_message or "UNAVAILABLE" in error_message:
                        return Response(
                            {
                                "error": "Gemini is temporarily busy. Please try again in a minute."
                            },
                            status=status.HTTP_503_SERVICE_UNAVAILABLE
                        )

                    return Response(
                        {"error": f"LLM analysis failed: {error_message}"},
                        status=status.HTTP_502_BAD_GATEWAY
                    )

        except Exception as exc:
            return Response(
                {"error": f"LLM connection failed: {str(exc)}"},
                status=status.HTTP_502_BAD_GATEWAY
            )