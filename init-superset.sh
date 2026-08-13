#!/bin/sh

# The tracking file will live inside your persistent docker volume storage folder
FLAG_FILE="/app/superset_home/.initialized_done"

if [ ! -f "$FLAG_FILE" ]; then
    echo "====== FIRST TIME BOOT DETECTED: RUNNING PROVISIONING CORE ======"
    
    # 1. Run migrations
    superset db upgrade

    # 2. Build master operator profile
    superset fab create-admin \
        --username admin \
        --firstname System \
        --lastname Administrator \
        --email "${SUPERSET_ADMIN_EMAIL:-admin@dev.local}" \
        --password "${SUPERSET_ADMIN_PASSWORD:?Set SUPERSET_ADMIN_PASSWORD in .env}"

    # 3. Lock in permission matrix
    superset init

    # Create the marker flag file so this block is bypassed on next startup
    touch "$FLAG_FILE"
    
    echo "====== ANALYTICS PROVISIONING COMPLETED SUCCESSFULLY ======"
else
    echo "====== PERSISTENT LAYOUT DETECTED: BYPASSING SETUP CONFIGS ======"
fi