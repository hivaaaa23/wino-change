import os
import zipfile

output_path = 'public/NOVA-Desktop-Buddy.zip'
os.makedirs('public', exist_ok=True)

# Remove existing zip if any
if os.path.exists(output_path):
    os.remove(output_path)

exclude_dirs = {
    'node_modules',
    'dist',
    'dist-electron',
    'release',
    '.git',
    '.aistudio',
    '__pycache__'
}

exclude_files = {
    'NOVA-Desktop-Buddy.zip'
}

count = 0
with zipfile.ZipFile(output_path, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk('.'):
        # Skip excluded dirs
        dirs[:] = [d for d in dirs if d not in exclude_dirs and not d.startswith('.')]
        if os.path.normpath(root).replace('\\', '/') in ('public/assets/aistudio', './public/assets/aistudio'):
            continue
        
        for file in files:
            if file in exclude_files:
                continue
            file_path = os.path.join(root, file)
            # Normalized archive path without leading ./
            arcname = os.path.normpath(file_path)
            if arcname.startswith('./'):
                arcname = arcname[2:]
            zf.write(file_path, arcname)
            count += 1

print(f"Packed {count} files into {output_path} (Size: {os.path.getsize(output_path)} bytes)")
