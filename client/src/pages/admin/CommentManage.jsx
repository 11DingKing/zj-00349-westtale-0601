import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  message,
  Tag,
  Popconfirm,
  Typography,
  Avatar,
  Tabs,
  Card,
  Switch,
  Tooltip,
  Row,
  Col,
  Statistic,
} from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  ClockCircleOutlined,
  MessageOutlined,
  WarningOutlined,
  SafetyCertificateOutlined,
  PlusOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { adminApi } from "../../api/index.js";
import { formatDateTime } from "../../utils/helpers.js";

const { Text, Paragraph } = Typography;

function CommentManage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [activeTab, setActiveTab] = useState("pending");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
  });

  const [swModalOpen, setSwModalOpen] = useState(false);
  const [sensitiveWords, setSensitiveWords] = useState([]);
  const [swLoading, setSwLoading] = useState(false);
  const [swEditing, setSwEditing] = useState(null);
  const [swForm] = Form.useForm();

  useEffect(() => {
    loadData();
  }, [activeTab, pagination.page, pagination.pageSize, flaggedOnly]);

  const loadData = async () => {
    try {
      setLoading(true);
      const status = activeTab === "all" ? undefined : activeTab;
      const params = {
        page: pagination.page,
        pageSize: pagination.pageSize,
      };
      if (status) params.status = status;
      if (flaggedOnly) params.flagged = 1;
      const result = await adminApi.getComments(params);
      const list = (result.list || []).map((c) => ({
        ...c,
        sensitiveHits: parseHits(c.sensitive_hits),
      }));
      setData(list);
      setPagination((prev) => ({ ...prev, total: result.total }));
      setSelectedRowKeys([]);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const parseHits = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch (e) {
      return [];
    }
  };

  const handleApprove = async (id) => {
    try {
      await adminApi.approveComment(id);
      message.success("审核通过");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleReject = async (id) => {
    try {
      await adminApi.rejectComment(id);
      message.success("已拒绝");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await adminApi.deleteComment(id);
      message.success("删除成功");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleBatch = async (action) => {
    if (selectedRowKeys.length === 0) {
      message.warning("请先勾选留言");
      return;
    }
    try {
      await adminApi.batchComments({ ids: selectedRowKeys, action });
      message.success(
        `已批量${action === "approve" ? "通过" : "拒绝"} ${selectedRowKeys.length} 条`,
      );
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const openSensitiveWords = async () => {
    setSwModalOpen(true);
    loadSensitiveWords();
  };

  const loadSensitiveWords = async () => {
    try {
      setSwLoading(true);
      const list = await adminApi.getSensitiveWords();
      setSensitiveWords(list);
    } catch (err) {
      message.error(err.message);
    } finally {
      setSwLoading(false);
    }
  };

  const handleSwSubmit = async (values) => {
    try {
      const payload = {
        word: values.word,
        category: values.category || "通用",
      };
      if (swEditing) {
        await adminApi.updateSensitiveWord(swEditing.id, payload);
        message.success("已更新");
      } else {
        await adminApi.createSensitiveWord(payload);
        message.success("已添加");
      }
      swForm.resetFields();
      setSwEditing(null);
      loadSensitiveWords();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleSwDelete = async (id) => {
    try {
      await adminApi.deleteSensitiveWord(id);
      message.success("已删除");
      loadSensitiveWords();
    } catch (err) {
      message.error(err.message);
    }
  };

  const getStatusTag = (status) => {
    const map = {
      pending: {
        color: "warning",
        text: "待审核",
        icon: <ClockCircleOutlined />,
      },
      approved: { color: "success", text: "已通过", icon: <CheckOutlined /> },
      rejected: { color: "error", text: "已拒绝", icon: <CloseOutlined /> },
    };
    const info = map[status] || map.pending;
    return (
      <Tag color={info.color}>
        {info.icon} {info.text}
      </Tag>
    );
  };

  const columns = [
    {
      title: "访客",
      dataIndex: "visitor_name",
      key: "visitor_name",
      width: 120,
      render: (text) => (
        <Space>
          <Avatar style={{ background: "#1890ff" }}>{text?.[0] || "游"}</Avatar>
          <Text strong>{text}</Text>
        </Space>
      ),
    },
    {
      title: "留言内容",
      dataIndex: "content",
      key: "content",
      render: (text, record) => (
        <div>
          <Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>
            {text}
          </Paragraph>
          {record.flagged === 1 && record.sensitiveHits.length > 0 && (
            <Tooltip title={`命中敏感词：${record.sensitiveHits.join("、")}`}>
              <Tag color="red" style={{ marginTop: 4, fontSize: 11 }}>
                <WarningOutlined /> 敏感词 {record.sensitiveHits.length}
              </Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "所属章节",
      dataIndex: "chapter_title",
      key: "chapter_title",
      width: 150,
      render: (text) => <Tag color="blue">{text}</Tag>,
    },
    {
      title: "点赞",
      dataIndex: "like_count",
      key: "like_count",
      width: 70,
    },
    {
      title: "状态",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status) => getStatusTag(status),
    },
    {
      title: "时间",
      dataIndex: "created_at",
      key: "created_at",
      width: 160,
      render: (v) => formatDateTime(v),
    },
    {
      title: "操作",
      key: "actions",
      width: 180,
      render: (_, record) => (
        <Space size="small">
          {record.status === "pending" && (
            <>
              <Button
                size="small"
                type="primary"
                ghost
                icon={<CheckOutlined />}
                onClick={() => handleApprove(record.id)}
              >
                通过
              </Button>
              <Button
                size="small"
                danger
                ghost
                icon={<CloseOutlined />}
                onClick={() => handleReject(record.id)}
              >
                拒绝
              </Button>
            </>
          )}
          <Popconfirm
            title="确定删除这条留言吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys),
  };

  const hasSelection = selectedRowKeys.length > 0;

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <Space wrap>
          <Text strong style={{ fontSize: 16 }}>
            留言审核
          </Text>
          {hasSelection && (
            <Space>
              <Text type="secondary">已选 {selectedRowKeys.length} 条</Text>
              <Button
                type="primary"
                ghost
                icon={<CheckOutlined />}
                onClick={() => handleBatch("approve")}
              >
                批量通过
              </Button>
              <Button
                danger
                ghost
                icon={<CloseOutlined />}
                onClick={() => handleBatch("reject")}
              >
                批量拒绝
              </Button>
            </Space>
          )}
        </Space>
        <Space>
          <Text type="secondary">仅看敏感命中</Text>
          <Switch
            checked={flaggedOnly}
            onChange={setFlaggedOnly}
            checkedChildren={<WarningOutlined />}
            unCheckedChildren="关"
          />
          <Button
            icon={<SafetyCertificateOutlined />}
            onClick={openSensitiveWords}
          >
            敏感词管理
          </Button>
        </Space>
      </div>

      <Card
        style={{ borderRadius: 8, border: "none" }}
        bodyStyle={{ padding: 0 }}
      >
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          style={{ padding: "0 24px" }}
          items={[
            {
              key: "pending",
              label: (
                <span>
                  <ClockCircleOutlined /> 待审核
                </span>
              ),
            },
            {
              key: "approved",
              label: (
                <span>
                  <CheckOutlined /> 已通过
                </span>
              ),
            },
            {
              key: "rejected",
              label: (
                <span>
                  <CloseOutlined /> 已拒绝
                </span>
              ),
            },
            {
              key: "all",
              label: (
                <span>
                  <MessageOutlined /> 全部
                </span>
              ),
            },
          ]}
        />
        <Table
          rowKey="id"
          loading={loading}
          dataSource={data}
          columns={columns}
          rowSelection={rowSelection}
          pagination={{
            current: pagination.page,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条留言`,
            onChange: (page, pageSize) =>
              setPagination((prev) => ({ ...prev, page, pageSize })),
          }}
        />
      </Card>

      <Modal
        title={
          <Space>
            <SafetyCertificateOutlined />
            <span>敏感词管理</span>
          </Space>
        }
        open={swModalOpen}
        onCancel={() => setSwModalOpen(false)}
        footer={null}
        width={620}
      >
        <Row gutter={12} style={{ marginBottom: 12 }}>
          <Col span={24}>
            <Form form={swForm} layout="inline" onFinish={handleSwSubmit}>
              <Form.Item
                name="word"
                rules={[{ required: true, message: "请输入敏感词" }]}
              >
                <Input
                  placeholder="敏感词"
                  maxLength={50}
                  style={{ width: 160 }}
                />
              </Form.Item>
              <Form.Item name="category">
                <Select
                  placeholder="分类"
                  style={{ width: 120 }}
                  allowClear
                  options={[
                    { value: "广告", label: "广告" },
                    { value: "违规", label: "违规" },
                    { value: "辱骂", label: "辱骂" },
                    { value: "通用", label: "通用" },
                  ]}
                />
              </Form.Item>
              <Form.Item>
                <Space>
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<PlusOutlined />}
                  >
                    {swEditing ? "保存" : "添加"}
                  </Button>
                  {swEditing && (
                    <Button
                      onClick={() => {
                        swForm.resetFields();
                        setSwEditing(null);
                      }}
                    >
                      取消编辑
                    </Button>
                  )}
                </Space>
              </Form.Item>
            </Form>
          </Col>
        </Row>
        <Table
          size="small"
          loading={swLoading}
          dataSource={sensitiveWords}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          columns={[
            {
              title: "敏感词",
              dataIndex: "word",
              key: "word",
              render: (t) => (
                <Text strong mark>
                  {t}
                </Text>
              ),
            },
            {
              title: "分类",
              dataIndex: "category",
              key: "category",
              width: 100,
              render: (t) => <Tag color="orange">{t || "通用"}</Tag>,
            },
            {
              title: "操作",
              key: "actions",
              width: 140,
              render: (_, record) => (
                <Space size="small">
                  <Button
                    size="small"
                    type="link"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setSwEditing(record);
                      swForm.setFieldsValue({
                        word: record.word,
                        category: record.category,
                      });
                    }}
                  >
                    编辑
                  </Button>
                  <Popconfirm
                    title="确定删除此敏感词？"
                    onConfirm={() => handleSwDelete(record.id)}
                    okText="删除"
                    cancelText="取消"
                  >
                    <Button
                      size="small"
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                    >
                      删除
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <Statistic
            title="敏感词总数"
            value={sensitiveWords.length}
            valueStyle={{ fontSize: 16 }}
          />
        </div>
      </Modal>
    </div>
  );
}

export default CommentManage;
