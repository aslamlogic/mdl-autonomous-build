FROM python:3.11-slim
WORKDIR /app
COPY run_diagnostics.py .
RUN pip install --no-cache-dir requests
VOLUME /artifacts
ENTRYPOINT ["python","run_diagnostics.py"]
