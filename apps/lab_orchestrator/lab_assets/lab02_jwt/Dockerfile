FROM vctp/kali-desktop:latest

WORKDIR /app

COPY server.py /app/server.py
COPY index.html /app/index.html

RUN chmod +x /app/server.py

EXPOSE 8000

ENTRYPOINT ["/usr/bin/python3", "-u", "/app/server.py"]
