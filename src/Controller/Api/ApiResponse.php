<?php

namespace App\Controller\Api;

use Symfony\Component\HttpFoundation\Response;

class ApiResponse extends Response
{
  private $code;
  private $msg;

  public function __construct(
    $content = '',
    $status = 200,
    $headers = [],
    $code = null,
    $msg = null
  ) {
    parent::__construct($content, $status, $headers);
    $this->code = $code;
    $this->msg = $msg;
  }

  public static function success(
    $content = '',
    $code = 200,
    $msg = 'success'
  ) {
    $response = new ApiResponse('', 200, ['Content-Type' => 'application/json'], $code, $msg);
    $data = [
      'code' => $code,
      'message' => $msg,
      'data' => json_decode($content),
    ];
    $response->setContent(json_encode($data));
    return $response;
  }

  public static function error(
    $content = '',
    $code = null,
    $msg = null
  ) {
    $response = new ApiResponse('', 500, ['Content-Type' => 'application/json'], $code, $msg);
    $data = [
        'code' => $code,
        'message' => $msg,
        'data' => json_decode($content),
    ];
    $response->setContent(json_encode($data));
    return $response;
  }

  /**
   * 客户端/业务错误（如缺少参数、字段不存在），默认 422，避免把可预期的校验失败报成 500。
   * Client/business error (bad payload, missing field) with a 4xx status instead of 500.
   */
  public static function fail(
    $code = null,
    $msg = null,
    $status = 422
  ) {
    $response = new ApiResponse('', $status, ['Content-Type' => 'application/json'], $code, $msg);
    $data = [
        'code' => $code,
        'message' => $msg,
        'data' => null,
    ];
    $response->setContent(json_encode($data));
    return $response;
  }
}
