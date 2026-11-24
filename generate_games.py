
import os
import json

# 当前仓库根目录
ROOT = os.path.dirname(os.path.abspath(__file__))

games = []

# 扫描根目录下的一级文件夹
for folder in sorted(os.listdir(ROOT)):
    folder_path = os.path.join(ROOT, folder)

    # 跳过文件和隐藏文件夹
    if not os.path.isdir(folder_path) or folder.startswith("."):
        continue

    # 检查文件夹中是否存在 index.html
    index_path = os.path.join(folder_path, "index.html")

    if os.path.isfile(index_path):
        games.append({
            "name": folder,
            "url": f"./{folder}/"
        })

# 生成 games.json
output_path = os.path.join(ROOT, "games.json")

with open(output_path, "w", encoding="utf-8") as f:
    json.dump(games, f, ensure_ascii=False, indent=2)

print(f"成功发现 {len(games)} 个游戏")
