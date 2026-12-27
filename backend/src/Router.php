<?php
declare(strict_types=1);

/**
 * Minimal, clean regex router supporting Express-style :params and wildcards.
 */
final class Router
{
    /** @var array<int, array{method: string, pattern: string, params: string[], handler: callable}> */
    private array $routes = [];

    public function add(string $method, string $path, callable $handler): void
    {
        $params = [];
        $regex = preg_replace_callback('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}|:([a-zA-Z_][a-zA-Z0-9_]*)/', function ($m) use (&$params) {
            $params[] = $m[1] !== '' ? $m[1] : $m[2];
            return '([^/]+)';
        }, $path);
        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => '#^' . $regex . '$#',
            'params' => $params,
            'handler' => $handler,
        ];
    }

    public function get(string $path, callable $handler): void { $this->add('GET', $path, $handler); }
    public function post(string $path, callable $handler): void { $this->add('POST', $path, $handler); }
    public function put(string $path, callable $handler): void { $this->add('PUT', $path, $handler); }
    public function delete(string $path, callable $handler): void { $this->add('DELETE', $path, $handler); }

    public function dispatch(string $method, string $uriPath): void
    {
        $method = strtoupper($method);
        $path = '/' . trim($uriPath, '/');
        if ($path === '//') {
            $path = '/';
        }

        // Normalize duplicate slashes; HTTP HEAD matches GET routes (like Express)
        $path = preg_replace('#/+#', '/', $path) ?? $path;
        $matchMethod = $method === 'HEAD' ? 'GET' : $method;

        foreach ($this->routes as $route) {
            if ($route['method'] !== $matchMethod) {
                continue;
            }
            if (preg_match($route['pattern'], $path, $matches)) {
                array_shift($matches);
                $named = [];
                foreach ($route['params'] as $idx => $name) {
                    $named[$name] = rawurldecode($matches[$idx] ?? '');
                }
                ($route['handler'])($named);
                return;
            }
        }

        Response::error('No such endpoint', 404, 'not-found');
    }
}
