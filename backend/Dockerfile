FROM python:3.14-slim
WORKDIR /service
COPY backend/requirements.lock .
RUN pip install --no-cache-dir -r requirements.lock && useradd -m store
COPY backend backend
RUN mkdir -p /media/uploads /service/.local && chown store /media/uploads /service/.local
ENV UPLOAD_DIR=/media/uploads
USER store
EXPOSE 8042
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--port","8042"]
