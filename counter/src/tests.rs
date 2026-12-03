use super::*;
use axum::{
    body::{Body, to_bytes},
    http::{Method, Request},
};
use tower::ServiceExt;

const ORIGIN: &str = "https://adityagupta.dev";

async fn request(app: &Router, method: Method, path: &str, origin: Option<&str>) -> Response {
    let mut request = Request::builder().method(method).uri(path);
    if let Some(origin) = origin {
        request = request.header(header::ORIGIN, origin);
    }
    app.clone()
        .oneshot(request.body(Body::empty()).unwrap())
        .await
        .unwrap()
}

#[tokio::test]
async fn counts_only_site_posts_and_persists_the_total() {
    let dir = env::temp_dir().join(format!(
        "page-counter-test-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&dir).unwrap();
    let file = dir.join("count.txt");
    let origin = HeaderValue::from_static(ORIGIN);
    let router = app(Counter::open(file.clone()).unwrap(), origin.clone());

    for (method, path, source, status) in [
        (
            Method::GET,
            "/count",
            Some(ORIGIN),
            StatusCode::METHOD_NOT_ALLOWED,
        ),
        (Method::POST, "/other", Some(ORIGIN), StatusCode::NOT_FOUND),
        (Method::POST, "/count", None, StatusCode::FORBIDDEN),
        (
            Method::POST,
            "/count",
            Some("https://other.example"),
            StatusCode::FORBIDDEN,
        ),
    ] {
        assert_eq!(
            request(&router, method, path, source).await.status(),
            status
        );
    }
    assert!(!file.exists());

    let (a, b) = tokio::join!(
        request(&router, Method::POST, "/count", Some(ORIGIN)),
        request(&router, Method::POST, "/count", Some(ORIGIN)),
    );
    let mut bodies = Vec::new();
    for response in [a, b] {
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(
            response.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN],
            ORIGIN
        );
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        assert_eq!(response.headers()[header::CONTENT_TYPE], "application/json");
        bodies.push(to_bytes(response.into_body(), 32).await.unwrap());
    }
    bodies.sort();
    assert_eq!(bodies, [r#"{"count":1}"#, r#"{"count":2}"#]);
    assert_eq!(fs::read_to_string(&file).unwrap(), "2\n");

    drop(router);
    let restarted = app(Counter::open(file.clone()).unwrap(), origin);
    let response = request(&restarted, Method::POST, "/count", Some(ORIGIN)).await;
    assert_eq!(
        to_bytes(response.into_body(), 32).await.unwrap(),
        r#"{"count":3}"#
    );
    fs::remove_dir_all(dir).unwrap();
}
