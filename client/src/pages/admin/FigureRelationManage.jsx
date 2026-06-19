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
  Card,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ShareAltOutlined,
} from "@ant-design/icons";
import { adminApi } from "../../api/index.js";

const { TextArea } = Input;
const { Text } = Typography;

const RELATION_TYPES = ["同部队", "战友", "上下级", "亲属"];

const RELATION_COLORS = {
  同部队: "blue",
  战友: "green",
  上下级: "orange",
  亲属: "purple",
};

function FigureRelationManage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [figures, setFigures] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [relations, figuresData] = await Promise.all([
        adminApi.getFigureRelations(),
        adminApi.getFigures(),
      ]);
      setData(relations);
      setFigures(figuresData);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingItem(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    form.setFieldsValue({
      figureIdA: item.figure_id_a,
      figureIdB: item.figure_id_b,
      relationType: item.relation_type,
      description: item.description,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id) => {
    try {
      await adminApi.deleteFigureRelation(id);
      message.success("删除成功");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleSubmit = async (values) => {
    try {
      setSubmitting(true);
      const payload = {
        figureIdA: parseInt(values.figureIdA),
        figureIdB: parseInt(values.figureIdB),
        relationType: values.relationType,
        description: values.description || "",
      };
      if (editingItem) {
        await adminApi.updateFigureRelation(editingItem.id, payload);
        message.success("更新成功");
      } else {
        await adminApi.createFigureRelation(payload);
        message.success("创建成功");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: "人物A",
      key: "figure_a",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.figure_a_name}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.figure_a_role}
          </Text>
        </Space>
      ),
    },
    {
      title: "关系",
      dataIndex: "relation_type",
      key: "relation_type",
      width: 100,
      render: (type) => (
        <Tag color={RELATION_COLORS[type] || "default"}>{type}</Tag>
      ),
    },
    {
      title: "人物B",
      key: "figure_b",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.figure_b_name}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.figure_b_role}
          </Text>
        </Space>
      ),
    },
    {
      title: "关系描述",
      dataIndex: "description",
      key: "description",
      ellipsis: true,
    },
    {
      title: "操作",
      key: "action",
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除该人物关系？"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card
        style={{ borderRadius: 8 }}
        title={
          <Space>
            <ShareAltOutlined style={{ color: "#c41e3a" }} />
            <Text strong>人物关系管理</Text>
            <Tag color="blue">{data.length} 条关系</Tag>
          </Space>
        }
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
            style={{
              background: "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
              border: "none",
            }}
          >
            新增关系
          </Button>
        }
      >
        <Table
          dataSource={data}
          columns={columns}
          rowKey="id"
          loading={loading}
          size="middle"
          pagination={{ pageSize: 15, showSizeChanger: false }}
        />
      </Card>

      <Modal
        title={editingItem ? "编辑人物关系" : "新增人物关系"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={560}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="figureIdA"
            label="人物 A"
            rules={[{ required: true, message: "请选择人物" }]}
          >
            <Select
              placeholder="选择人物"
              showSearch
              optionFilterProp="label"
              options={figures.map((f) => ({
                label: `${f.name}（${f.role || "未知"}）`,
                value: f.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="figureIdB"
            label="人物 B"
            rules={[{ required: true, message: "请选择人物" }]}
          >
            <Select
              placeholder="选择人物"
              showSearch
              optionFilterProp="label"
              options={figures.map((f) => ({
                label: `${f.name}（${f.role || "未知"}）`,
                value: f.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="relationType"
            label="关系类型"
            rules={[{ required: true, message: "请选择关系类型" }]}
          >
            <Select
              placeholder="选择关系类型"
              options={RELATION_TYPES.map((t) => ({ label: t, value: t }))}
            />
          </Form.Item>

          <Form.Item name="description" label="关系描述">
            <TextArea
              rows={3}
              placeholder="描述两人之间的关系，如：同属红五军，军长与政治部主任"
              maxLength={200}
              showCount
            />
          </Form.Item>

          <Form.Item style={{ margin: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>取消</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                style={{
                  background:
                    "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                  border: "none",
                }}
              >
                {editingItem ? "保存" : "创建"}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default FigureRelationManage;
