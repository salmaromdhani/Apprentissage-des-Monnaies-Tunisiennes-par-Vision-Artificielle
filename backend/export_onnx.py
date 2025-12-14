# export_onnx.py
# Script simple pour exporter YOLO vers ONNX

from ultralytics import YOLO
import os

print("=" * 60)
print(" EXPORT YOLO VERS ONNX")
print("=" * 60)

# Chemin de votre modèle
model_path = "C:/Users/romdh/projet_iot/runs/detect/train/weights/best.pt"

# Vérifier que le fichier existe
if not os.path.exists(model_path):
    print(f" Fichier non trouvé: {model_path}")
    exit(1)

print(f" Fichier trouvé: {model_path}")
print(f" Chargement du modèle...")

try:
    # Charger le modèle
    model = YOLO(model_path)
    
    print(f" Modèle chargé!")
    print(f" Classes: {model.names}")
    
    # Exporter en ONNX
    print(f"\n Export vers ONNX en cours...")
    onnx_path = model.export(format='onnx', simplify=True)
    
    print(f"\n EXPORT RÉUSSI! ")
    print(f" Fichier créé: {onnx_path}")
    
    # Taille du fichier
    size_mb = os.path.getsize(onnx_path) / (1024 * 1024)
    print(f" Taille: {size_mb:.2f} MB")
    
except Exception as e:
    print(f"\n ERREUR: {e}")
    print(f"\n Assurez-vous d'avoir installé:")
    print(f"   pip install ultralytics onnx")