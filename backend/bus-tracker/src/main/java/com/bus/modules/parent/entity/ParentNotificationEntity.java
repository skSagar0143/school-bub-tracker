package com.bus.modules.parent.entity;

import java.time.LocalDateTime;
import java.util.UUID;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "parent_notifications", indexes = {
        @Index(name = "idx_parent_notification_user_created", columnList = "recipient_user_id,created_at"),
        @Index(name = "idx_parent_notification_user_read", columnList = "recipient_user_id,is_read")
})
@Getter
@Setter
@NoArgsConstructor
public class ParentNotificationEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipient_user_id", nullable = false)
    private UUID recipientUserId;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "trip_id")
    private Long tripId;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(name = "is_read", nullable = false)
    private boolean read;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
