FROM python:3.11-slim
RUN pip install requests
COPY run_diagnostics.py /run_diagnostics.py
ENTRYPOINT ["python3", "/run_diagnostics.py"]
