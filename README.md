# Ticking Timer

[Open Ticking Timer](https://ticking-timer.s3.us-east-1.amazonaws.com/index.html)

The countdown ticks faster and louder during the last ten seconds and ends with an explosion sound.

## Run locally

Open site/index.html directly or run the following from the repository root and visit http://localhost:8000.

    python3 -m http.server 8000 --directory site

Click a number to type a duration, use the arrows, or choose a preset. Reset restores the original duration. Keep the tab open and the device awake for sound.

## Deploy to S3

For an existing web-hosting bucket configured to serve index.html, replace YOUR_BUCKET with the bucket name and run with authorized AWS credentials.

    aws s3 sync site/ s3://YOUR_BUCKET/

Only the two files inside site/ are needed. For HTTPS you can serve the bucket through CloudFront with index.html as the default root object.

## License

Ticking Timer is licensed under the [Apache License 2.0](LICENSE).
