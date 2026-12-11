@echo off
echo Installing dependencies...
pip install -r requirements.txt
echo Starting ToneSync AI Voice Generator on http://127.0.0.1:5050
python server.py
pause
