export GOOGLE_CLOUD_PROJECT="horsescrapper"

gcloud config set project $GOOGLE_CLOUD_PROJECT

gcloud config set run/region us-central1

npm install 


gcloud functions deploy horse-backend \
--service-account=65335921637-compute@developer.gserviceaccount.com \
--entry-point=app \
--gen2 \
--region=us-central1 \
--memory=4G \
--runtime=nodejs20 \
--trigger-http \
--allow-unauthenticated